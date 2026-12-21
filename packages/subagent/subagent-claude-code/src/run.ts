/**
 * One-shot Claude Code lifecycle: invoke the official Agent SDK, place its
 * real CLI process under the shared subprocess owner, map only strict SDK
 * success to completion, and dispose to whole-tree quiescence.
 *
 * @module @deepseek-ai/dsh-subagent-claude-code/run
 */

import { randomUUID } from 'node:crypto'
import {
  query as officialQuery,
  type Options,
  type PermissionMode,
  type Query,
  type SDKMessage,
  type SDKRateLimitInfo,
  type SDKResultMessage,
  type SpawnOptions,
} from '@anthropic-ai/claude-agent-sdk'
import { isQuotaExceededError, LlmError, QUOTA_EXCEEDED_CODE, quotaRetryAfter } from '@deepseek-ai/dsh-llm'
import type { ContentBlock, TokenUsage } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import {
  settleRunResult,
  subprocessRunHandle,
  type SubagentResult,
  type SubagentRun,
  type SubagentStartRequest,
  type SubagentStopReason,
} from '@deepseek-ai/dsh-subagent'
import {
  scrubbedParentEnv,
  type SubprocessHandle,
  type SubprocessSpawnSpec,
} from '@deepseek-ai/dsh-subprocess'
import {
  claudeSpawnSpec,
  ManagedClaudeCodeProcess,
} from './process.ts'
import { initReportedModel, resultReportedCostUsd, resultReportedUsage } from './bridge.ts'
import type { BridgedRun } from './bridge.ts'

/** Default POSIX grace between subprocess termination tiers. */
export const DEFAULT_DISPOSE_GRACE_MS = 3_000

/**
 * The pinned SDK's permission-mode vocabulary, restated as values so the config
 * schema can reject anything else at load. Protocol constant, not a tunable.
 */
export const PERMISSION_MODES = ['default', 'acceptEdits', 'bypassPermissions', 'plan', 'dontAsk', 'auto'] as const satisfies readonly PermissionMode[]

/* jscpd:ignore-start -- sibling providers intentionally keep product-private
 * run inputs and error normalization instead of adding a shared lifecycle owner. */
/** Fully resolved inputs for one official Claude Agent SDK query. */
export interface ClaudeCodeRunSpec {
  /** Parent Session workspace supplied to the SDK and real CLI. */
  readonly cwd: string
  /** Exact native Claude Code executable resolved from the host PATH. */
  readonly executable: string
  /**
   * Absolute `cmd.exe` resolved from the host PATH, present on win32. It is the
   * first argv element of a `.cmd`/`.bat` shim spawn, so the shell is never
   * looked up by bare name in the workspace.
   */
  readonly cmdExecutable?: string
  /** Explicit deployment/test environment layered after shared scrubbing. */
  readonly env: Record<string, string>
  /** Subprocess termination grace passed to the shared process-tree owner. */
  readonly disposeGraceMs: number
  /** Shared subprocess service spawn operation. */
  readonly spawn: (spec: SubprocessSpawnSpec) => SubprocessHandle
  /** Diagnostic sink for a post-publication error flattened into a result. */
  readonly onError?: (error: Error, stopReason: SubagentStopReason) => void
  /** Product permission mode for this run; absent leaves the product's default. */
  readonly permissionMode?: PermissionMode
  /**
   * Model the product must run, as the caller named it in
   * `SubagentStartRequest.model`; absent leaves whatever the host's own
   * settings select. The SDK carries it to the CLI's `--model`, so an
   * identifier the product does not accept fails the run instead of silently
   * selecting another model.
   */
  readonly model?: string
  /**
   * Tool names the product auto-approves, for the black-box mode. Empty or
   * absent leaves the product's default; bridge mode supplies its own.
   */
  readonly allowedTools?: readonly string[]
  /**
   * The live bridge when the caller requested `harnessTools`, absent in the
   * black-box mode. Its presence is what replaces the product's own tool
   * surface, publishes the child harness agent as the run's local agent, and
   * records the run in that child's session.
   */
  readonly bridge?: BridgedRun
}

function thrown(value: unknown): Error {
  /* v8 ignore next -- typed SDK and subprocess failures reject with Error. */
  return value instanceof Error ? value : new Error(String(value))
}
/* jscpd:ignore-end */

/**
 * Validate and preserve the one-shot task before crossing the SDK boundary.
 * @param prompt - task content accepted from the shared subagent service.
 * @returns the exact text sequence as one SDK prompt.
 */
export function textTask(prompt: readonly ContentBlock[]): string {
  if (prompt.length === 0) {
    throw new Error('subagent-claude-code: the one-shot task must contain only text blocks')
  }
  const texts: string[] = []
  for (const block of prompt) {
    if (block.type !== 'text') {
      throw new Error('subagent-claude-code: the one-shot task must contain only text blocks')
    }
    texts.push(block.text)
  }
  if (texts.every(text => text.trim().length === 0)) {
    throw new Error('subagent-claude-code: the one-shot task must not be empty')
  }
  return texts.join('')
}

/**
 * Strictly derive the only SDK result that can complete a shared run. A result
 * the installation's usage limit refused — the CLI published a rate-limit
 * event in the `rejected` state, or the result's text is the product's
 * usage-limit notice — throws the seam's `QUOTA` failure carrying the delay
 * until the stated reset (the event's `resetsAt` in unix seconds, else the
 * notice's clock time), because that refusal is a state of the route rather
 * than of this task; every other refusal throws a plain error.
 * @param message - an official discriminated result union.
 * @param rateLimit - the last rate-limit event the run published, when it published one.
 * @param now - epoch milliseconds the result was read at; the reset delay is measured from it.
 * @returns exact final text for a successful, non-error result.
 */
export function successfulResult(
  message: SDKResultMessage,
  rateLimit?: SDKRateLimitInfo,
  now: number = Date.now(),
): string {
  if (message.subtype === 'success' && !message.is_error && message.result.trim().length > 0) return message.result
  const reported = message.subtype === 'success' ? message.result : message.errors.join('; ')
  if (rateLimit?.status === 'rejected' || isQuotaExceededError(reported)) {
    throw new LlmError(
      `subagent-claude-code: Claude Code refused the run at its usage limit: ${reported}`,
      QUOTA_EXCEEDED_CODE,
      quotaRetryAfter(reported, now, rateLimit?.resetsAt),
    )
  }
  const detail = message.subtype === 'success'
    ? 'success result was marked as an error or contained no answer'
    : reported || message.subtype
  throw new Error(`subagent-claude-code: Claude Code failed: ${detail}`)
}

/**
 * Consume the complete SDK stream and require one strict success plus normal
 * iterator completion.
 * @param query - published official SDK query.
 * @param observe - the bridge's fold into the child session, absent in black-box mode.
 * @returns the completed shared result.
 */
export async function consumeClaudeQuery(
  query: AsyncIterable<SDKMessage>,
  observe?: (message: SDKMessage) => void,
): Promise<SubagentResult> {
  let answer: string | undefined
  // The newest rate-limit state the installation published; a `rejected` one
  // is the structured account of a usage-limit refusal.
  let rateLimit: SDKRateLimitInfo | undefined
  for await (const message of query) {
    observe?.(message)
    if (message.type === 'rate_limit_event') rateLimit = message.rate_limit_info
    if (message.type !== 'result') continue
    answer = successfulResult(message, rateLimit)
  }
  if (answer === undefined) {
    throw new Error('subagent-claude-code: Claude Code ended without a result')
  }
  return {
    output: [{ type: 'text', text: answer }],
    stopReason: 'completed',
  }
}

/**
 * Close the official query, terminate the managed process tree, and wait for
 * the subprocess owner to prove it is gone.
 * @param query - official SDK query, when creation reached that point.
 * @param child - shared-service handle that owns the CLI process tree.
 */
export async function disposeClaudeCodeChild(
  query: Pick<Query, 'close'> | undefined,
  child: SubprocessHandle,
): Promise<void> {
  const failures: Error[] = []
  try {
    query?.close()
  } catch (error: unknown) {
    failures.push(thrown(error))
  }

  if (child.pid > 0) {
    child.terminate()
    try {
      await child.waitForExit()
    } catch (error: unknown) {
      failures.push(thrown(error))
    }
  }
  try {
    await child.done
  } catch (error: unknown) {
    failures.push(thrown(error))
  }

  const firstFailure = failures[0]
  if (failures.length === 1 && firstFailure !== undefined) throw firstFailure
  if (failures.length > 1) {
    throw new AggregateError(
      failures,
      'subagent-claude-code: query and process cleanup failed',
    )
  }
}

/**
 * Build the fixed official SDK options for one one-shot provider run.
 * @param spec - Workspace, environment, process service, and disposal policy.
 * @param controller - per-run cancellation owner.
 * @param capture - receives the real managed child synchronously from the SDK hook.
 * @returns options that inherit native settings while disabling persistence and user questions.
 */
export function claudeQueryOptions(
  spec: ClaudeCodeRunSpec,
  controller: AbortController,
  capture: (child: SubprocessHandle) => void,
): Options {
  return {
    abortController: controller,
    cwd: spec.cwd,
    pathToClaudeCodeExecutable: spec.executable,
    env: { ...scrubbedParentEnv(), ...spec.env },
    persistSession: false,
    disallowedTools: ['AskUserQuestion'],
    spawnClaudeCodeProcess: (options: SpawnOptions) => {
      const child = spec.spawn(claudeSpawnSpec(options, spec.disposeGraceMs, spec.cmdExecutable))
      capture(child)
      return new ManagedClaudeCodeProcess(child)
    },
    ...spec.permissionMode === undefined ? {} : {
      permissionMode: spec.permissionMode,
      // The SDK refuses `bypassPermissions` without this acknowledgement; the
      // deployment that configured that mode is the intent it asks for.
      ...spec.permissionMode === 'bypassPermissions' ? { allowDangerouslySkipPermissions: true } : {},
    },
    ...spec.allowedTools === undefined || spec.allowedTools.length === 0
      ? {}
      : { allowedTools: [...spec.allowedTools] },
    ...spec.model === undefined ? {} : { model: spec.model },
    // Last, so the bridge's closed tool surface cannot be widened by anything
    // above it.
    ...spec.bridge?.options,
  }
}

/**
 * Start one official Claude Agent SDK query and publish its one-shot run.
 * @param request - resolved shared subagent request.
 * @param spec - Workspace, environment, process service, and diagnostic policy.
 * @returns the published run after both Query and real CLI handle exist.
 */
export async function startClaudeCodeRun(
  request: SubagentStartRequest,
  spec: ClaudeCodeRunSpec,
): Promise<SubagentRun> {
  const prompt = textTask(request.prompt)
  if (request.signal.aborted) {
    throw new Error('subagent-claude-code: request was aborted before SDK startup')
  }

  const controller = new AbortController()
  const requestCancel = (): void => {
    if (!controller.signal.aborted) {
      controller.abort(new Error('subagent-claude-code: run cancelled locally'))
    }
  }
  const onAbort = (): void => { requestCancel() }
  request.signal.addEventListener('abort', onAbort, { once: true })

  let child: SubprocessHandle | undefined
  let query: Query | undefined
  try {
    query = officialQuery({
      prompt,
      options: claudeQueryOptions(spec, controller, (captured) => {
        child = captured
      }),
    })
    if (child === undefined || child.pid <= 0) {
      throw new Error(
        'subagent-claude-code: official SDK did not publish a controllable Claude Code process',
      )
    }
    if (controller.signal.aborted) {
      throw new Error('subagent-claude-code: request was aborted before SDK startup')
    }
  } catch (error: unknown) {
    request.signal.removeEventListener('abort', onAbort)
    const cancelledBeforeCleanup = controller.signal.aborted
    requestCancel()
    if (child !== undefined) {
      try {
        await disposeClaudeCodeChild(query, child)
      } catch (disposeError: unknown) {
        throw new AggregateError(
          [thrown(error), thrown(disposeError)],
          'subagent-claude-code: startup failed and CLI cleanup also failed',
        )
      }
    } else if (query !== undefined) {
      try {
        query.close()
      } catch (disposeError: unknown) {
        throw new AggregateError(
          [thrown(error), thrown(disposeError)],
          'subagent-claude-code: startup failed and query cleanup also failed',
        )
      }
    }
    // oxlint-disable-next-line typescript/no-unnecessary-condition -- the request can abort while process cleanup is awaited.
    if (cancelledBeforeCleanup || request.signal.aborted) {
      throw new Error('subagent-claude-code: request was aborted before SDK startup')
    }
    throw thrown(error)
  }

  const publishedQuery = query
  const publishedChild = child
  const bridge = spec.bridge
  // Observed here as well as inside the bridge because the black-box mode has
  // no bridge: each record keeps what the product said on every settlement
  // path, and both read the one SDK stream through the same three readers.
  let reportedModel: string | undefined
  let reportedUsage: TokenUsage | undefined
  let reportedCostUsd: number | undefined
  const observe = (message: SDKMessage): void => {
    reportedModel = initReportedModel(message) ?? reportedModel
    reportedUsage = resultReportedUsage(message) ?? reportedUsage
    reportedCostUsd = resultReportedCostUsd(message) ?? reportedCostUsd
    bridge?.observe(message)
  }
  const result = settleRunResult({
    attempt: () => consumeClaudeQuery(publishedQuery, observe),
    collectOutput: () => [],
    cancelled: () => controller.signal.aborted,
    onError: spec.onError,
    signal: request.signal,
    onAbort,
  }).then((settled): SubagentResult => {
    bridge?.settle(settled.stopReason)
    return {
      ...settled,
      ...reportedModel === undefined ? {} : { reportedModel },
      ...reportedUsage === undefined ? {} : { reportedUsage },
      ...reportedCostUsd === undefined ? {} : { reportedCostUsd },
    }
  })

  return subprocessRunHandle({
    id: bridge?.id ?? SessionId(randomUUID()),
    ...bridge === undefined ? {} : { localAgent: bridge.agent },
    result,
    signal: request.signal,
    onAbort,
    requestCancel,
    teardown: async () => {
      try {
        await disposeClaudeCodeChild(publishedQuery, publishedChild)
      } finally {
        // The child agent and its served turn are released even when the CLI's
        // own teardown failed: the run's durable record must still close.
        await bridge?.release()
      }
    },
  })
}
