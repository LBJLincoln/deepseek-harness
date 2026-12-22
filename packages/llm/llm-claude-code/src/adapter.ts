/**
 * The adapter that serves this route: every `stream()` is one query to the
 * operator's Claude Code installation through the official Agent SDK.
 *
 * The product executes no harness tool and reads no workspace — its built-in
 * tools and filesystem settings are switched off, and the only tools it is
 * offered are this route's own MCP declarations, which run nothing. Every tool
 * call comes back to the harness agent loop, which runs it exactly as it does
 * for any other route.
 *
 * Whether the query carries the whole conversation or resumes the product
 * session that already holds it is this route's own choice, made per request
 * under the configured `sessionContinuity` and recorded on the answer. Every
 * query runs in the requesting harness session's working directory, which the
 * installation states to the model and files the product session under, and
 * asks the model the installation last changed that session to, when it did.
 *
 * A resumed step whose message has more blocks than the service looks back
 * over is stored in stages first, by queries that end when the model begins to
 * answer and leave no trace.
 *
 * @module @deepseek-ai/dsh-llm-claude-code/adapter
 */

import {
  deleteSession,
  query as officialQuery,
  type Options,
  type NonNullableUsage,
  type Query,
  type SDKAssistantMessage,
  type SDKMessage,
  type SDKRateLimitInfo,
  type SDKResultMessage,
  type SpawnOptions,
} from '@anthropic-ai/claude-agent-sdk'
import { errorChain, LlmAdapter, LlmError, QUOTA_EXCEEDED_CODE, quotaRetryAfter } from '@deepseek-ai/dsh-llm'
import type {
  GenerateOptions,
  LlmModelInfo,
  LlmProviderInfo,
  LlmResolvedModelInfo,
  ResolvedRetryPolicy,
  StreamChunk,
  TokenUsage,
} from '@deepseek-ai/dsh-llm'
import type { Session } from '@deepseek-ai/dsh-session'
import {
  scrubbedParentEnv,
  type SubprocessHandle,
  type SubprocessSpawnSpec,
} from '@deepseek-ai/dsh-subprocess'
import { idleWatchdog, timeoutOf } from '@deepseek-ai/dsh-timeout'
import {
  continuityKey,
  conversationDigest,
  planContinuity,
  ProductSessionTable,
} from './continuity.ts'
import { reportedModelSwitch, switchedModel } from './model-switch.ts'
import { claudeSpawnSpec, ManagedClaudeCodeProcess } from './process.ts'
import { promptContent, queryPrompt, type PictureStore, type PromptContent } from './prompt.ts'
import { renderConversation } from './render.ts'
import {
  answerChunks,
  deliversAnswer,
  isUsageLimitRefusal,
  mapUsage,
  parseAnswer,
  resultFailure,
  standingMessages,
  TRANSPORT_CODE,
} from './response.ts'
import { answerBlocks, prefixStages } from './stages.ts'
import { MCP_SERVER_NAME, toolOffer } from './tools.ts'
import type {
  ClaudeCodeModel,
  ClaudeCodeReplayState,
  ContinuityPlan,
  ConversationRendering,
  ResolvedClaudeCodeOptions,
  ToolOffer,
} from './types.ts'
import { ReportedWindows, reportedWindow } from './window.ts'

/**
 * Turn bound for every query, where a turn is one assistant message.
 *
 * One `generate()` is one model response, and this bound is what guarantees
 * it: the product answers once and the query ends. A reply that calls tools
 * reaches the bound after the product ran the offered call — the route's
 * declarations execute nothing — and the SDK reports that as `error_max_turns`
 * carrying the reply, which is this route's normal terminal for a tool-calling
 * answer rather than a failure. Fixed rather than configurable because it is
 * what makes one query one model response.
 */
export const MAX_TURNS = 1

/** Names a request that offers no tools accepts in a reply: none. */
const NO_OFFERED_TOOLS: ReadonlySet<string> = new Set()

/** Permission posture: never prompt, and deny anything not pre-approved. */
export const PERMISSION_MODE = 'dontAsk'

/**
 * Environment that keeps the installation from expanding message text. It looks
 * for `@` mentions in every message it is sent and replaces them: a path by the
 * file's content, an agent's name by an instruction to start that agent. The
 * text of this route's messages is tool output, file content, and other
 * people's words, so a mention in it must reach the model as text. Fixed, and
 * applied over the configured `env`, because it is a security property of the
 * route.
 */
const VERBATIM_MESSAGES_ENV = { CLAUDE_CODE_DISABLE_ATTACHMENTS: '1' } satisfies Options['env']

/**
 * Environment that keeps the installation from summarizing a product session
 * on its own when it nears a limit of its choosing, which the operator's own
 * settings can lower. The harness log says what the conversation holds, and
 * the harness decides when it is cut; a product session that forgot part of it
 * would answer from less than the log records. Fixed for that reason, and
 * applied over the configured `env`. A conversation that has grown too long is
 * refused instead, which the harness recovers from.
 */
const WHOLE_CONVERSATION_ENV = { DISABLE_AUTO_COMPACT: '1' } satisfies Options['env']

/**
 * Settings that deny the installation every file read of its own, whichever
 * way a message or a later version of it asks for one. The harness reads files
 * through its own tools; the installation needs none.
 */
const NO_FILE_READS = { permissions: { deny: ['Read(//**)'] } } satisfies Options['settings']

/** CLI flag, without a value, that keeps a message from running one of the installation's commands or skills. */
const NO_COMMANDS = { 'disable-slash-commands': null } satisfies Options['extraArgs']

/** Timeout code carried by this route's idle watchdog. */
export const STREAM_IDLE_TIMEOUT_CODE = 'LLM_STREAM_IDLE_TIMEOUT'

/** Code for an installation whose CLI could not be resolved on this host. */
export const MISSING_EXECUTABLE_CODE = 'MISSING_EXECUTABLE'

/** Bare CLI name resolved through the subprocess seam's execution world. */
export const CLAUDE_CODE_COMMAND = 'claude'

/** Host services one adapter instance needs; supplied by the plugin. */
export interface ClaudeCodeAdapterDependencies {
  /** Resolve the installation's CLI in the subprocess seam's execution world. */
  resolveExecutable: (
    env: Readonly<Record<string, string>>,
    signal?: AbortSignal,
  ) => Promise<string>
  /** Start the CLI under the shared process-tree owner. */
  spawn: (spec: SubprocessSpawnSpec) => SubprocessHandle
  /**
   * Directory the query of one request runs in, given the request's session
   * identity: the requesting harness session's working directory, or the
   * harness process's own for a request that names no session or whose session
   * records none. The installation states this directory to the model as its
   * working directory and files the product session under it. Throws for a
   * session the store does not hold.
   */
  cwd: (sessionId: GenerateOptions['sessionId']) => string
  /**
   * Log of the session a request names, which holds the model the installation
   * last changed that session to. `undefined` for a request that names no
   * session: a change reported for one is over with its answer.
   */
  log: (sessionId: GenerateOptions['sessionId']) => SessionLog | undefined
  /** Store that holds the pictures of a conversation; `undefined` in a composition that mounts none. */
  attachments: () => PictureStore | undefined
  /** Write one line for the operator to the process log. */
  notice: (text: string) => void
}

/** What the route reads from and appends to a harness session. */
export type SessionLog = Pick<Session, 'events' | 'append'>

/** What one query left behind when it ended. */
interface QueryOutcome {
  /** The query's account of itself. */
  readonly result: SDKResultMessage
  /** Newest rate-limit state the installation published, when it published one. */
  readonly rateLimit: SDKRateLimitInfo | undefined
  /** The assistant messages the answer consists of. */
  readonly assistants: readonly SDKAssistantMessage[]
  /** Every assistant message published, which is what a kept product session holds. */
  readonly published: readonly SDKAssistantMessage[]
  /** Harness tool names the query offered. */
  readonly offered: ReadonlySet<string>
}

/** Everything one query needs after the request has been resolved and rendered. */
export interface ClaudeCodeQuerySpec {
  /** Validated route facts for this request. */
  readonly options: ResolvedClaudeCodeOptions
  /**
   * Catalog entry the request selected, whose `productModel` is the model to
   * ask: the configured one, or the one the installation changed the session to.
   */
  readonly model: ClaudeCodeModel
  /** Which product session this step runs in and where, whether it resumes one, and what it sends. */
  readonly plan: ContinuityPlan
  /** The request's tools as an in-process MCP server, absent when it offers none. */
  readonly offer: ToolOffer | undefined
  /** Exact CLI path resolved through the subprocess seam. */
  readonly executable: string
  /** Cancellation owner handed to the SDK. */
  readonly controller: AbortController
  /** Start the CLI under the shared process-tree owner. */
  readonly spawn: (spec: SubprocessSpawnSpec) => SubprocessHandle
  /** Receives the managed child synchronously from the SDK's spawn hook. */
  readonly capture: (child: SubprocessHandle) => void
}

/**
 * Session options for one query: which product session it runs in, and whether
 * the installation keeps that session on disk for a later step to resume.
 *
 * A resumed query names the session it continues, and adds its turn to it only
 * when a later step has to find it there; a query that a later step may resume
 * names the session it is creating so the route can address it again. A query
 * nothing will resume persists nothing, which is what leaves a `per-query`
 * route with no transcript to clean up.
 */
function sessionOptions(plan: ContinuityPlan): Options {
  if (plan.kind === 'resumed') {
    return { persistSession: plan.kept, resume: plan.productSessionId }
  }
  return plan.continuable
    ? { persistSession: true, sessionId: plan.productSessionId }
    : { persistSession: false }
}

/**
 * Record how one step reached the installation, and which model answered it,
 * on the answer it produced.
 *
 * The seam logs the finish chunk verbatim and carries its adapter state onto
 * the assembled assistant message, so the session log distinguishes a step
 * that resumed a product session from one that sent the whole conversation,
 * names why whenever a `per-session` route could not resume, and names the
 * model behind the catalog id on every answer.
 * @param plan - the continuity this step ran under.
 * @param answeredBy - the model that wrote the answer, as the installation
 *   names it; `undefined` for a query that published no message.
 * @param prefixUsage - usage of the queries that stored the beginning of this step's message.
 * @returns the adapter-private state for this step's finish chunk.
 */
export function replayState(
  plan: ContinuityPlan,
  answeredBy: string | undefined,
  prefixUsage: readonly TokenUsage[] = [],
): ClaudeCodeReplayState {
  return {
    continuity: plan.kind,
    productSessionId: plan.productSessionId,
    ...plan.kind === 'resumed' || plan.fallback === undefined ? {} : { fallback: plan.fallback },
    ...answeredBy === undefined ? {} : { answeredBy },
    ...prefixUsage.length === 0 ? {} : { prefixUsage },
  }
}

/**
 * Build the fixed SDK options for one query.
 *
 * `includePartialMessages` is what keeps the idle watchdog armed: the product
 * takes seconds to answer, and its partial assistant events are the only
 * evidence the installation is alive before the result arrives.
 * @param spec - resolved route facts, continuity plan, tool offer, and process ownership.
 * @returns options that give the product the harness prompt, the harness tools, and nothing else.
 */
export function claudeQueryOptions(spec: ClaudeCodeQuerySpec): Options {
  return {
    abortController: spec.controller,
    cwd: spec.plan.cwd,
    pathToClaudeCodeExecutable: spec.executable,
    env: { ...scrubbedParentEnv(), ...spec.options.env, ...VERBATIM_MESSAGES_ENV, ...WHOLE_CONVERSATION_ENV },
    // The harness prompt is the prompt: a custom string replaces the product's
    // own preset instead of appending to it.
    systemPrompt: spec.plan.rendered.systemPrompt,
    includePartialMessages: true,
    maxTurns: MAX_TURNS,
    permissionMode: PERMISSION_MODE,
    // The product's own tools stay off, and the only names it may call are the
    // harness tools this request offered. No filesystem settings: the query
    // reads nothing but the prompt and the tools this route hands it.
    tools: [],
    allowedTools: spec.offer === undefined ? [] : [...spec.offer.allowedTools],
    disallowedTools: ['AskUserQuestion'],
    mcpServers: spec.offer === undefined ? {} : { [MCP_SERVER_NAME]: spec.offer.server },
    strictMcpConfig: true,
    settingSources: [],
    settings: NO_FILE_READS,
    extraArgs: NO_COMMANDS,
    ...sessionOptions(spec.plan),
    ...spec.model.productModel === undefined ? {} : { model: spec.model.productModel },
    ...spec.options.effort === undefined ? {} : { effort: spec.options.effort },
    ...spec.options.thinking === undefined ? {} : { thinking: spec.options.thinking },
    spawnClaudeCodeProcess: (options: SpawnOptions) => {
      const child = spec.spawn(claudeSpawnSpec(options, spec.options.disposeGraceMs))
      spec.capture(child)
      return new ManagedClaudeCodeProcess(child)
    },
  }
}

/* jscpd:ignore-start -- the subagent seam's Claude Code provider tears its own
 * run down the same way; each seam owns the process lifetime of the product it
 * drives, and neither package may depend on the other. */
function thrown(value: unknown): Error {
  /* v8 ignore next -- the SDK and subprocess seams reject with Error. */
  return value instanceof Error ? value : new Error(String(value))
}

/**
 * Close the query and the tool server it was offered, terminate the managed
 * process tree, and wait for the subprocess owner to prove it is gone.
 * @param query - the published SDK query, when creation reached that point.
 * @param child - the shared handle owning the CLI process tree, when the SDK spawned one.
 * @param offer - the request's tool offer, when it carried tools.
 */
export async function disposeQuery(
  query: Pick<Query, 'close'> | undefined,
  child: SubprocessHandle | undefined,
  offer?: Pick<ToolOffer, 'close'>,
): Promise<void> {
  const failures: Error[] = []
  try {
    query?.close()
  } catch (error: unknown) {
    failures.push(thrown(error))
  }
  if (offer !== undefined) {
    try {
      await offer.close()
    } catch (error: unknown) {
      failures.push(thrown(error))
    }
  }
  if (child !== undefined && child.pid > 0) {
    child.terminate()
    try {
      await child.waitForExit()
      await child.done
    } catch (error: unknown) {
      failures.push(thrown(error))
    }
  }
  const firstFailure = failures[0]
  if (failures.length === 1 && firstFailure !== undefined) throw firstFailure
  if (failures.length > 1) {
    throw new AggregateError(failures, 'llm-claude-code: query and process cleanup failed')
  }
}
/* jscpd:ignore-end */

/**
 * One `LlmAdapter` for the single route this plugin registers. Route facts are
 * resolved once at load, so every request uses the same validated catalog,
 * environment, and timeouts.
 */
export class ClaudeCodeAdapter extends LlmAdapter {
  private readonly sessions: ProductSessionTable
  private readonly windows = new ReportedWindows()

  constructor(
    private readonly options: ResolvedClaudeCodeOptions,
    private readonly deps: ClaudeCodeAdapterDependencies,
  ) {
    super()
    this.sessions = new ProductSessionTable(
      this.options.resumableSessionLimit,
      (productSessionId, cwd) => { this.releaseTranscript(productSessionId, cwd) },
    )
  }

  /**
   * Release every product session this route created, which is what the
   * installation's store is left without when the plugin unloads.
   */
  dispose(): void {
    this.sessions.clear()
  }

  /**
   * Delete one product session's transcript from the installation's store,
   * where it is filed under the directory the session was created in.
   *
   * The deletion runs against the operator's own directory and outlives the
   * request that triggered it, so a store that refuses — a transcript the
   * operator already removed, a directory gone read-only — leaves the route
   * with one file it did not clean up rather than a failed harness step.
   */
  private releaseTranscript(productSessionId: string, cwd: string): void {
    // Swallows every rejection the installation's store can raise for one
    // delete — a transcript the operator already removed, a directory gone
    // read-only — because the deletion outlives the request that triggered it
    // and nothing downstream is waiting on it.
    void deleteSession(productSessionId, { dir: cwd }).catch(() => {})
  }

  /** Select the catalog entry a request named, or refuse the request. */
  private entry(model: string): ClaudeCodeModel {
    const found = this.options.models.find(candidate => candidate.id === model)
    if (found === undefined) {
      throw new LlmError(
        `llm-claude-code: provider route "${this.options.provider}" has no configured model "${model}"`,
        'UNKNOWN_MODEL',
      )
    }
    return found
  }

  /**
   * The catalog entry one request asks: the one it named, with the model the
   * installation changed its session to in place of the configured one.
   */
  private entryInForce(options: GenerateOptions, log: SessionLog | undefined): ClaudeCodeModel {
    const entry = this.entry(options.model)
    const switched = log === undefined ? undefined : switchedModel(log.events, options)
    return switched === undefined ? entry : { ...entry, productModel: switched }
  }

  /**
   * Append a change of the session's model to its log the moment the
   * installation reports it. The answer that follows can still fail, and the
   * next request must ask the new model in that case too. A report that names
   * the model already in force adds nothing, so the user reads each change
   * once: a second request of the session can be under way while the first one
   * is declined, and is then declined itself.
   */
  private recordModelSwitch(options: GenerateOptions, log: SessionLog | undefined, message: SDKMessage): void {
    const reported = reportedModelSwitch(message)
    if (reported === undefined || log === undefined) return
    if (switchedModel(log.events, options) === reported.to) return
    log.append('request/model-switch', { provider: options.provider, model: options.model, ...reported })
  }

  /**
   * Use the window the installation reports for the model that answered from
   * here on. The agent loop resolves it anew for every step and logs a changed
   * one in the session.
   */
  private learnWindow(options: GenerateOptions, outcome: QueryOutcome): void {
    const model = outcome.published.at(-1)?.message.model
    if (model === undefined) return
    const window = reportedWindow(outcome.result, model)
    const entry = this.entry(options.model)
    if (window === undefined || !this.windows.learn(entry, model, window)) return
    this.deps.notice(
      `llm-claude-code: the installation reports a context window of ${window} tokens for ${model};`
      + ` ${this.options.provider}/${entry.id} is configured with ${entry.contextWindow ?? 'none'} and uses the reported one from now on`,
    )
  }

  /** Describe one catalog entry for a selector. */
  private info(provider: string, model: ClaudeCodeModel): LlmModelInfo {
    return {
      provider,
      id: model.id,
      name: model.name ?? model.id,
      ...model.description === undefined ? {} : { description: model.description },
      inputModalities: ['text', 'image'],
    }
  }

  override providerInfo(provider: string): LlmProviderInfo {
    return { id: provider, name: this.options.displayName }
  }

  override providerRetryPolicy(_provider: string): ResolvedRetryPolicy {
    return this.options.retryPolicy
  }

  override listModels(provider: string): Promise<readonly LlmModelInfo[]> {
    return Promise.resolve(this.options.models.map(model => this.info(provider, model)))
  }

  override resolveModel(provider: string, model: string): Promise<LlmResolvedModelInfo> {
    // An undeclared model rejects rather than throwing synchronously, so a
    // caller that only awaits the returned promise still sees the refusal.
    return Promise.resolve().then(() => {
      const entry = this.entry(model)
      const contextWindow = this.windows.of(entry)
      return {
        ...this.info(provider, entry),
        ...contextWindow === undefined ? {} : { context: { contextWindow } },
      }
    })
  }

  override async * stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    yield* await this.runQuery(options)
  }

  /**
   * Resolve the directory one step runs in, plan its continuity, read the
   * pictures it sends, store the beginning of a long message, run its query,
   * and keep the route's record of the product session in step with what that
   * query left behind.
   *
   * A picture that cannot be read and a caller that cancels while the beginning
   * of a message is stored end the step before its own query starts, so a
   * product session that holds the earlier messages stays resumable.
   *
   * A step whose query does not deliver an answer may still have written its
   * prompt into the product session, so what that session holds is no longer
   * what any record describes: the record goes, and with it the transcript.
   */
  private async runQuery(options: GenerateOptions): Promise<StreamChunk[]> {
    const cwd = this.deps.cwd(options.sessionId)
    const rendering = renderConversation(options)
    const plan = planContinuity(this.options.sessionContinuity, options, rendering, cwd, this.sessions)
    const content = await promptContent(plan.rendered.prompt, this.deps.attachments(), options.signal)
    const prefixUsage = await this.storePrefix(options, plan, content)
    const key = continuityKey(options)
    try {
      const outcome = await this.converse(options, plan, content)
      this.learnWindow(options, outcome)
      if (!deliversAnswer(outcome.result, outcome.assistants)) throw resultFailure(outcome.result, outcome.rateLimit)
      const { result, assistants } = outcome
      const state = replayState(plan, assistants.at(-1)?.message.model, prefixUsage)
      const chunks = answerChunks(parseAnswer(assistants, outcome.offered), result.usage, result.uuid, state)
      this.record(options, rendering, plan, key, outcome)
      return chunks
    } catch (error: unknown) {
      if (key !== undefined) this.sessions.retire(key)
      if (plan.kind === 'fresh' && plan.continuable) this.releaseTranscript(plan.productSessionId, plan.cwd)
      throw error
    }
  }

  /**
   * Record what the product session holds now that this step's prompt reached
   * it, so the next step can resume it. A step no later step can resume — a
   * `per-query` route, a request with no session identity, or an auxiliary one
   * that only read the conversation's session — records nothing.
   */
  private record(
    options: GenerateOptions,
    rendering: ConversationRendering,
    plan: ContinuityPlan,
    key: string | undefined,
    outcome: QueryOutcome,
  ): void {
    if (key === undefined || !(plan.kind === 'fresh' ? plan.continuable : plan.kept)) return
    const heldMessages = options.messages.length
    this.sessions.set(key, {
      productSessionId: plan.productSessionId,
      cwd: plan.cwd,
      heldMessages,
      digest: conversationDigest(options, rendering, heldMessages),
      answerBlocks: answerBlocks(outcome.published),
    })
  }

  /**
   * Store the beginning of a resumed step's message when the whole of it lies
   * beyond the service's lookback, so that the step's own query finds the
   * conversation in the cache instead of writing it again. A stage that is not
   * answered costs money, not the step: it ends the storing, because a later
   * part is within reach of a stored one only, and the step's own query meets a
   * lasting failure itself and reports it.
   * @returns what each stage used, in order; empty for a message within reach.
   * @throws {LlmError} `ABORTED` for a caller that cancels meanwhile.
   */
  private async storePrefix(
    options: GenerateOptions,
    plan: ContinuityPlan,
    content: PromptContent,
  ): Promise<readonly TokenUsage[]> {
    if (plan.kind === 'fresh' || typeof content === 'string') return []
    // A query that is not kept gets no line per picture.
    const lines = plan.kept ? content.filter(block => block.type === 'image').length : 0
    const stored: TokenUsage[] = []
    for (const end of prefixStages(content, plan.answerBlocks, lines)) {
      const before = stored.length
      try {
        await this.converse(options, { ...plan, kept: false }, content.slice(0, end), (message, stop) => {
          // The stored part can be read as soon as the answer begins; the answer itself is not wanted.
          if (message.type !== 'stream_event' || message.event.type !== 'message_start') return
          stored.push(mapUsage(message.event.message.usage as NonNullableUsage))
          stop()
        })
      } catch (error: unknown) {
        // Any other failure is one of this stage alone, or the end of an
        // installation that had to be stopped with its process.
        if (options.signal?.aborted === true) throw error
      }
      if (stored.length === before) break
    }
    return stored
  }

  /**
   * Run one planned query to its end. Cancellation, idle expiry, and every
   * failure without a result become a coded `LlmError`, which the seam turns
   * into the stream's terminal finish; a result that carries no answer is the
   * caller's to judge.
   * @param options - the harness request.
   * @param plan - the product session the query runs in.
   * @param content - what the query sends.
   * @param observe - sees every message as it arrives, with a function that ends the answer early.
   * @returns the result and the messages around it.
   */
  private async converse(
    options: GenerateOptions,
    plan: ContinuityPlan,
    content: PromptContent,
    observe: (message: SDKMessage, stop: () => void) => void = () => {},
  ): Promise<QueryOutcome> {
    const log = this.deps.log(options.sessionId)
    const model = this.entryInForce(options, log)
    const offer = toolOffer(options.tools ?? [])
    const executable = await this.resolveExecutable(options.signal)
    const consumer = new AbortController()
    const upstream = options.signal === undefined
      ? consumer.signal
      : AbortSignal.any([options.signal, consumer.signal])
    using watchdog = idleWatchdog(upstream, this.options.queryTimeoutMs, STREAM_IDLE_TIMEOUT_CODE)
    const controller = new AbortController()
    // One listener covers all three ways a query stops early: caller
    // cancellation and the idle timeout both abort the watchdog's fused
    // signal, and the consumer controller aborts it during teardown.
    const cancelQuery = (): void => { controller.abort(watchdog.signal.reason) }
    watchdog.signal.addEventListener('abort', cancelQuery, { once: true })

    let child: SubprocessHandle | undefined
    let query: Query | undefined
    let result: SDKResultMessage | undefined
    // The newest rate-limit state the installation published during the query;
    // a `rejected` one is the structured account of a usage-limit refusal.
    let rateLimit: SDKRateLimitInfo | undefined
    let assistants: readonly SDKAssistantMessage[] = []
    const published: SDKAssistantMessage[] = []
    try {
      const running = query = officialQuery({
        prompt: queryPrompt(content),
        options: claudeQueryOptions({
          options: this.options,
          model,
          plan,
          offer,
          executable,
          controller,
          spawn: spec => this.deps.spawn(spec),
          capture: (captured) => { child = captured },
        }),
      })
      // An installation that can no longer be asked to stop is stopped with its process.
      const stop = (): void => {
        running.interrupt().catch(() => { controller.abort(new Error('llm-claude-code: the answer is not wanted')) })
      }
      const iterator = running[Symbol.asyncIterator]()
      while (true) {
        const next = await watchdog.next(iterator)
        if (next.done) break
        const message = next.value
        assistants = standingMessages(assistants, message)
        if (message.type === 'assistant') published.push(message)
        if (message.type === 'result') result = message
        if (message.type === 'rate_limit_event') rateLimit = message.rate_limit_info
        this.recordModelSwitch(options, log, message)
        observe(message, stop)
      }
    } catch (error: unknown) {
      const failure = this.queryFailure(error, options.signal, watchdog.signal, rateLimit)
      // The SDK reports a failed result by publishing it and then throwing. A
      // throw that follows a result is a second account of the same query, and
      // the result is the better one. Cancellation and idle expiry are the
      // exception: the harness stopped this query, so its own reason outranks
      // whatever the product managed to publish.
      if (result === undefined || failure.harnessStopped) throw failure.error
    } finally {
      watchdog.signal.removeEventListener('abort', cancelQuery)
      consumer.abort(new Error('llm-claude-code: query consumer stopped'))
      await disposeQuery(query, child, offer)
    }

    if (result === undefined) {
      throw new LlmError('llm-claude-code: the query ended without a result', 'STREAM_CLOSED')
    }
    return { result, rateLimit, assistants, published, offered: offer?.names ?? NO_OFFERED_TOOLS }
  }

  /** Resolve the installation's CLI, naming the fix when the host has none. */
  private async resolveExecutable(signal?: AbortSignal): Promise<string> {
    try {
      return await this.deps.resolveExecutable(this.options.env, signal)
    } catch (error: unknown) {
      throw new LlmError(
        `llm-claude-code: no "${CLAUDE_CODE_COMMAND}" executable on this host; install Claude Code`
        + ' or put its directory on the launching PATH',
        MISSING_EXECUTABLE_CODE,
        { cause: error },
      )
    }
  }

  /**
   * Classify one failure raised while the query was running: the seam-coded
   * error, and whether the harness itself stopped the query, in which case its
   * own reason outranks whatever result the product published.
   */
  private queryFailure(
    error: unknown,
    caller: AbortSignal | undefined,
    fused: AbortSignal,
    rateLimit: SDKRateLimitInfo | undefined,
  ): { error: LlmError; harnessStopped: boolean } {
    if (timeoutOf(fused, STREAM_IDLE_TIMEOUT_CODE) !== undefined) {
      return {
        error: new LlmError(
          `llm-claude-code: the query produced nothing for ${this.options.queryTimeoutMs}ms`,
          'TIMEOUT',
          { cause: error },
        ),
        harnessStopped: true,
      }
    }
    if (caller?.aborted === true) {
      return {
        error: new LlmError('llm-claude-code: the query was aborted by the caller', 'ABORTED', { cause: error }),
        harnessStopped: true,
      }
    }
    // The SDK reports some refusals by throwing rather than by publishing a
    // result, so the rendered chain is the only record of what the product
    // said; the durable failure carries the message, not the live cause. A
    // chain that carries the usage-limit notice is that refusal.
    const detail = errorChain(error)
    const text = `llm-claude-code: the query failed: ${detail}`
    if (isUsageLimitRefusal(rateLimit, detail)) {
      return {
        error: new LlmError(text, QUOTA_EXCEEDED_CODE, { cause: error, ...quotaRetryAfter(detail, Date.now(), rateLimit?.resetsAt) }),
        harnessStopped: false,
      }
    }
    return { error: new LlmError(text, TRANSPORT_CODE, { cause: error }), harnessStopped: false }
  }
}
