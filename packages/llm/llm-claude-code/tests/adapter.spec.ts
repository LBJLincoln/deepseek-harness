/**
 * One `generate()` is one query: the request rendered into the product's
 * inputs, its tools offered as native MCP tools, the reply read back out of the
 * query's assistant messages, and every failure — cancellation, idle expiry, a
 * refused product result, a missing CLI — mapped onto the seam's codes. The
 * SDK's `query` is mocked throughout; the real installation is exercised by
 * this package's e2e suites.
 */

import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Options, Query, SDKMessage, SDKResultMessage } from '@anthropic-ai/claude-agent-sdk'
import { Context } from '@deepseek-ai/cordis'
import { AttachmentStore } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentRef, StoredImageAttachment } from '@deepseek-ai/dsh-attachment'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'
import LlmRuntime, { BlockAssembler, CallId, createAssistantMessage, createToolResultMessage, createUserMessage } from '@deepseek-ai/dsh-llm'
import type { GenerateOptions, LlmError, Message, StreamChunk } from '@deepseek-ai/dsh-llm'
import SessionStore, { Session, SessionId } from '@deepseek-ai/dsh-session'
import SubprocessRuntime from '@deepseek-ai/dsh-subprocess'
import type {
  SubprocessHandle,
  SubprocessSpawnSpec,
  SubprocessTerminalHandle,
} from '@deepseek-ai/dsh-subprocess'
import * as LlmClaudeCode from '../src/index.ts'
import * as invariant from '../src/invariant.ts'
import { ClaudeCodeAdapter, claudeQueryOptions, disposeQuery } from '../src/adapter.ts'
import { resolveAdapterOptions } from '../src/config.ts'
import type { Config } from '../src/config.ts'
import type { ClaudeCodeAdapterDependencies } from '../src/adapter.ts'
import type { PictureStore, QueryPrompt } from '../src/prompt.ts'
import {
  assistantMessage,
  attributedMessage,
  BASE_CONFIG,
  BASH_TOOL,
  DECLINED_NOTICE,
  declinedNote,
  declinedReport,
  routeConfig,
  errorResult,
  fakeChild,
  overloadedReport,
  partialMessage,
  picture,
  pictureStore,
  rateLimitEvent,
  request,
  successResult,
  textBlock,
  toolConversation,
  toolUseBlock,
  usage,
  usageLimitResult,
  USAGE_LIMIT_NOTICE,
  type FakeChild,
  type Picture,
} from './fixture.ts'

type QueryFactory = (params: { prompt: QueryPrompt; options: Options }) => Query

const queryMock = vi.hoisted(() => vi.fn<QueryFactory>())
const deleteSessionMock = vi.hoisted(() => vi.fn<(id: string, options?: unknown) => Promise<void>>(
  () => Promise.resolve(),
))

vi.mock('@anthropic-ai/claude-agent-sdk', async importOriginal => ({
  ...await importOriginal<typeof import('@anthropic-ai/claude-agent-sdk')>(),
  query: queryMock,
  deleteSession: deleteSessionMock,
}))

interface QueryScript {
  /** Messages the query publishes, in order. */
  readonly messages?: readonly SDKMessage[]
  /** Milliseconds to wait before each message. */
  readonly gapMs?: number
  /** Thrown while iterating instead of publishing the next message. */
  readonly failWith?: Error
  /** Thrown by `close()` during teardown. */
  readonly closeError?: Error
  /** Managed child the query claims through the SDK's spawn hook. */
  readonly child?: FakeChild
}

let capturedOptions: Options | undefined
const closes = vi.fn()

function script(config: QueryScript = {}): void {
  queryMock.mockImplementation(({ options }) => {
    capturedOptions = options
    if (config.child !== undefined) {
      options.spawnClaudeCodeProcess?.({
        command: '/usr/bin/claude',
        args: [],
        cwd: process.cwd(),
        env: { PATH: '/usr/bin' },
      } as never)
    }
    const signal = options.abortController?.signal
    const iterator = (async function* published(): AsyncGenerator<SDKMessage> {
      for (const message of config.messages ?? []) {
        if (config.gapMs !== undefined) {
          // The real SDK settles promptly once its controller aborts; a mock
          // that ignored the signal would never exercise cancellation.
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, config.gapMs)
            signal?.addEventListener('abort', () => {
              clearTimeout(timer)
              resolve()
            }, { once: true })
          })
        }
        if (signal?.aborted === true) throw new Error('the query was aborted')
        yield message
      }
      if (config.failWith !== undefined) throw config.failWith
    })()
    return {
      [Symbol.asyncIterator]: () => iterator,
      close: () => {
        closes()
        if (config.closeError !== undefined) throw config.closeError
      },
    } as unknown as Query
  })
}

/** A subprocess service whose executable resolution and spawn are test-owned. */
class StubSubprocess extends SubprocessRuntime {
  static executable: string | Error = '/usr/bin/claude'
  static spawned: SubprocessSpawnSpec[] = []
  static child: SubprocessHandle | undefined

  resolveExecutable(): Promise<string> {
    if (StubSubprocess.executable instanceof Error) return Promise.reject(StubSubprocess.executable)
    return Promise.resolve(StubSubprocess.executable)
  }

  spawn(spec: SubprocessSpawnSpec): SubprocessHandle {
    StubSubprocess.spawned.push(spec)
    if (StubSubprocess.child === undefined) throw new Error('the fixture spawned no child')
    return StubSubprocess.child
  }

  spawnTerminal(): Promise<SubprocessTerminalHandle> {
    return Promise.reject(new Error('the fixture allocates no terminal'))
  }
}

const spawnCalls: SubprocessSpawnSpec[] = []

/** An absolute directory a harness session may record; nothing here opens it. */
const WORKSPACE = resolve(tmpdir(), 'dsh-llm-claude-code-workspace')

function deps(overrides: Partial<ClaudeCodeAdapterDependencies> = {}): ClaudeCodeAdapterDependencies {
  return {
    resolveExecutable: () => Promise.resolve('/usr/bin/claude'),
    spawn: (spec) => {
      spawnCalls.push(spec)
      return fakeChild().handle
    },
    cwd: () => process.cwd(),
    log: () => undefined,
    attachments: () => undefined,
    notice: () => {},
    ...overrides,
  }
}

function adapter(config: Config = BASE_CONFIG, overrides: Partial<ClaudeCodeAdapterDependencies> = {}): ClaudeCodeAdapter {
  return new ClaudeCodeAdapter(resolveAdapterOptions(config), deps(overrides))
}

async function collect(chunks: AsyncIterable<StreamChunk>): Promise<StreamChunk[]> {
  const seen: StreamChunk[] = []
  for await (const chunk of chunks) seen.push(chunk)
  return seen
}

/** Run one request through the adapter and surface its failure, if any. */
async function failureOf(options: GenerateOptions, instance = adapter()): Promise<unknown> {
  try {
    await collect(instance.stream(options))
    return undefined
  } catch (error: unknown) {
    return error
  }
}

beforeEach(() => {
  capturedOptions = undefined
  closes.mockClear()
  deleteSessionMock.mockClear()
  spawnCalls.length = 0
  StubSubprocess.executable = '/usr/bin/claude'
  StubSubprocess.spawned = []
  StubSubprocess.child = undefined
  script()
})

afterEach(() => {
  queryMock.mockReset()
  vi.useRealTimers()
})

describe('one query per request', () => {
  it('renders the request, reads the reply\'s text and call, and reports usage', async () => {
    script({
      messages: [
        partialMessage(),
        assistantMessage(textBlock('done')),
        assistantMessage(toolUseBlock('mcp__dsh__bash', { command: 'ls' })),
        errorResult('error_max_turns', ['Reached maximum number of turns (1)']),
      ],
    })

    const chunks = await collect(adapter().stream(request({
      messages: toolConversation(),
      tools: [BASH_TOOL],
    })))
    const assembler = new BlockAssembler()
    for (const chunk of chunks) assembler.push(chunk)

    expect(assembler.blocks()).toEqual([
      { type: 'text', text: 'done' },
      { type: 'tool-call', id: 'r1-0', name: 'bash', arguments: '{"command":"ls"}' },
    ])
    expect(assembler.finish).toEqual({ kind: 'tool-calls' })
    expect(assembler.usage).toEqual({
      inputTokens: 11,
      outputTokens: 7,
      cacheReadTokens: 3,
      cacheWriteTokens: 2,
    })
    expect(queryMock.mock.calls[0]?.[0].prompt).toContain('<dsh-tool-call id="call-1" name="bash">')
  })

  it('offers the request\'s tools as the only names the query allows', async () => {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    await collect(adapter().stream(request({ tools: [BASH_TOOL] })))

    expect(capturedOptions?.allowedTools).toEqual(['mcp__dsh__bash'])
    expect(capturedOptions?.tools).toEqual([])
    expect(Object.keys(capturedOptions?.mcpServers ?? {})).toEqual(['dsh'])
    expect(capturedOptions?.mcpServers?.['dsh']).toMatchObject({ type: 'sdk', name: 'dsh' })
  })

  it('builds no MCP server for a request that offers no tools', async () => {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    await collect(adapter().stream(request()))

    expect(capturedOptions?.mcpServers).toEqual({})
    expect(capturedOptions?.allowedTools).toEqual([])
  })

  it('finishes a text-only reply with a plain stop', async () => {
    script({ messages: [assistantMessage(textBlock('hello')), successResult()] })
    const chunks = await collect(adapter().stream(request()))
    expect(chunks.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
  })

  it('gives the product the harness prompt and no settings or session of its own', async () => {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    await collect(adapter(routeConfig({
      models: [{ id: 'default', productModel: 'installation-default' }],
      env: { CLAUDE_AGENT_SDK_CLIENT_APP: 'dsh/1' },
      effort: 'high',
      thinking: { type: 'adaptive' },
    })).stream(request()))

    expect(capturedOptions).toMatchObject({
      systemPrompt: 'You are the harness.',
      includePartialMessages: true,
      maxTurns: 1,
      permissionMode: 'dontAsk',
      tools: [],
      disallowedTools: ['AskUserQuestion'],
      strictMcpConfig: true,
      settingSources: [],
      persistSession: false,
      pathToClaudeCodeExecutable: '/usr/bin/claude',
      model: 'installation-default',
      effort: 'high',
      thinking: { type: 'adaptive' },
    })
    expect(capturedOptions).not.toHaveProperty('outputFormat')
    expect(capturedOptions?.env?.['CLAUDE_AGENT_SDK_CLIENT_APP']).toBe('dsh/1')
  })

  it('keeps message text verbatim: no mention expanded, no file read, no command run, whatever the operator configured', async () => {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    await collect(adapter(routeConfig({ env: { CLAUDE_CODE_DISABLE_ATTACHMENTS: '0' } })).stream(request()))

    expect(capturedOptions?.env?.['CLAUDE_CODE_DISABLE_ATTACHMENTS']).toBe('1')
    expect(capturedOptions?.settings).toEqual({ permissions: { deny: ['Read(//**)'] } })
    expect(capturedOptions?.extraArgs).toEqual({ 'disable-slash-commands': null })
  })

  it('keeps the installation from summarizing a product session on its own, whatever the operator configured', async () => {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    await collect(adapter(routeConfig({ env: { DISABLE_AUTO_COMPACT: '0' } })).stream(request()))

    expect(capturedOptions?.env?.['DISABLE_AUTO_COMPACT']).toBe('1')
  })

  it('omits the product model when the operator let the installation choose', async () => {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    await collect(adapter().stream(request()))
    expect(capturedOptions).not.toHaveProperty('model')
  })

  it('places the SDK-spawned CLI under the shared process owner and tears it down', async () => {
    const child = fakeChild()
    script({ messages: [assistantMessage(textBlock('ok')), successResult()], child })

    await collect(adapter(BASE_CONFIG, { spawn: () => child.handle }).stream(request()))

    expect(child.terminate).toHaveBeenCalledTimes(1)
    expect(closes).toHaveBeenCalledTimes(1)
  })
})

describe('the directory a query runs in', () => {
  const SESSION = SessionId('sess-cwd')

  it('runs the query in the directory resolved for the request\'s session', async () => {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    const resolved: GenerateOptions['sessionId'][] = []
    const instance = adapter(BASE_CONFIG, {
      cwd: (sessionId) => {
        resolved.push(sessionId)
        return WORKSPACE
      },
    })

    await collect(instance.stream(request({ sessionId: SESSION })))

    expect(resolved).toEqual([SESSION])
    expect(capturedOptions?.cwd).toBe(WORKSPACE)
  })

  it('refuses the request before any query when the directory cannot be resolved', async () => {
    const instance = adapter(BASE_CONFIG, {
      cwd: () => { throw new Error('no such session') },
    })
    expect(await failureOf(request({ sessionId: SESSION }), instance)).toMatchObject({ message: 'no such session' })
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('deletes a product session from the directory it was created in', async () => {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    const instance = adapter(BASE_CONFIG, { cwd: () => WORKSPACE })
    await collect(instance.stream(request({ sessionId: SESSION })))
    const productSessionId = capturedOptions?.sessionId

    instance.dispose()

    expect(deleteSessionMock).toHaveBeenCalledWith(productSessionId, { dir: WORKSPACE })
  })

  it('runs fresh and releases the old product session when the conversation\'s directory moved', async () => {
    const directories = [WORKSPACE, resolve(WORKSPACE, 'moved')]
    const instance = adapter(BASE_CONFIG, { cwd: () => directories.shift() ?? '' })
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    await collect(instance.stream(request({ sessionId: SESSION, messages: history(0) })))
    const first = capturedOptions

    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    const chunks = await collect(instance.stream(request({ sessionId: SESSION, messages: history(1) })))

    expect(capturedOptions).not.toHaveProperty('resume')
    expect(capturedOptions?.cwd).toBe(resolve(WORKSPACE, 'moved'))
    expect(chunks.at(-1)).toMatchObject({ replayState: { continuity: 'fresh', fallback: 'cwd-changed' } })
    expect(deleteSessionMock).toHaveBeenCalledWith(first?.sessionId, { dir: WORKSPACE })
  })
})

/** The conversation after `rounds` completed steps, newest turn last. */
function history(rounds: number): Message[] {
  const messages: Message[] = [
    createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'start' }] }),
  ]
  for (let round = 0; round < rounds; round += 1) {
    messages.push(createAssistantMessage({
      source: { provider: 'claude-code', model: 'default' },
      content: [{ type: 'text', text: `answer ${round}` }],
    }))
    messages.push(createUserMessage({
      source: { kind: 'user' },
      content: [{ type: 'text', text: `next ${round}` }],
    }))
  }
  return messages
}

describe('failure classification', () => {
  it('refuses a model the operator did not declare, before any query', async () => {
    expect(await failureOf(request({ model: 'other' })))
      .toMatchObject({ code: 'UNKNOWN_MODEL' })
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('names the missing installation when the host has no CLI', async () => {
    const instance = adapter(BASE_CONFIG, {
      resolveExecutable: () => Promise.reject(new Error('claude not found')),
    })
    expect(await failureOf(request(), instance)).toMatchObject({ code: 'MISSING_EXECUTABLE' })
  })

  it('maps a turn bound reached with no tool call onto the seam code', async () => {
    script({ messages: [assistantMessage(textBlock('thinking out loud')), errorResult('error_max_turns')] })
    expect(await failureOf(request())).toMatchObject({ code: 'MAX_TURNS' })
  })

  it('maps a product-side API failure on a successful result to a retryable transport failure', async () => {
    script({
      messages: [
        assistantMessage(textBlock('API Error: Unable to connect to API: Self-signed certificate detected')),
        successResult({
          is_error: true,
          result: 'API Error: Unable to connect to API: Self-signed certificate detected',
          stop_reason: 'stop_sequence',
        }),
      ],
    })
    const failure = await failureOf(request())
    expect(failure).toMatchObject({ code: 'TRANSPORT' })
    expect((failure as Error).message).toContain('Self-signed certificate detected')
  })

  it('classifies the installation\'s usage-limit refusal as quota, from the rejected event and from the notice alone', async () => {
    // The event and the notice together, as a query refused by a spent window publishes them.
    script({
      messages: [
        rateLimitEvent({ status: 'rejected', rateLimitType: 'five_hour', resetsAt: Math.floor(Date.now() / 1000) + 3600 }),
        usageLimitResult(),
      ],
    })
    const structured = await failureOf(request())
    expect(structured).toMatchObject({ code: 'QUOTA' })
    expect((structured as LlmError).failure.providerRetryAfterMs).toBeGreaterThan(3500 * 1000)

    // The notice alone, which is what the recorded run's logs prove the
    // product published: quota, with the reset read from the notice's clock time.
    script({ messages: [usageLimitResult()] })
    const noticed = await failureOf(request())
    expect(noticed).toMatchObject({ code: 'QUOTA', message: `llm-claude-code: the query failed: success api_error stop_sequence ${USAGE_LIMIT_NOTICE}` })
    expect((noticed as LlmError).failure.providerRetryAfterMs).toBeGreaterThan(0)
  })

  it('classifies a thrown refusal by its notice, and prefers the published result over a throw that follows it', async () => {
    script({ failWith: new Error(`Claude Code process exited: ${USAGE_LIMIT_NOTICE}`) })
    const thrown = await failureOf(request())
    expect(thrown).toMatchObject({ code: 'QUOTA', message: `llm-claude-code: the query failed: Claude Code process exited: ${USAGE_LIMIT_NOTICE}` })
    expect((thrown as LlmError).failure.providerRetryAfterMs).toBeGreaterThan(0)

    // The result carries the API status the throw cannot; the harness did not
    // stop this query, so the result is the account that is kept.
    script({
      messages: [usageLimitResult({ api_error_status: 429 })],
      failWith: new Error(`Claude Code process exited: ${USAGE_LIMIT_NOTICE}`),
    })
    expect(await failureOf(request())).toMatchObject({ code: 'QUOTA', failure: { status: 429 } })
  })

  it('treats a query that ended without a result as a closed stream', async () => {
    script({ messages: [partialMessage()] })
    expect(await failureOf(request())).toMatchObject({ code: 'STREAM_CLOSED' })
  })

  it('refuses a reply that called a tool the request did not offer', async () => {
    script({
      messages: [
        assistantMessage(toolUseBlock('mcp__dsh__write_file', { path: 'a.txt' })),
        errorResult('error_max_turns'),
      ],
    })
    expect(await failureOf(request({ tools: [BASH_TOOL] })))
      .toMatchObject({ code: 'MALFORMED_RESPONSE' })
  })

  it('reports a query that published no assistant message as an empty response', async () => {
    script({ messages: [successResult()] })
    expect(await failureOf(request())).toMatchObject({ code: 'EMPTY_RESPONSE' })
  })

  it('classifies the published result, not the throw the SDK raises after it', async () => {
    script({
      messages: [
        assistantMessage(toolUseBlock('bash', { command: 'ls' })),
        errorResult('error_max_turns', ['Reached maximum number of turns (1)']),
      ],
      failWith: new Error('Claude Code process exited with code 1'),
    })

    const chunks = await collect(adapter().stream(request({ tools: [BASH_TOOL] })))
    expect(chunks.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'tool-calls' } })
  })

  it('keeps caller cancellation over a result the product had already published', async () => {
    const controller = new AbortController()
    script({
      messages: [assistantMessage(textBlock('done')), successResult(), partialMessage()],
      gapMs: 20,
    })
    const pending = failureOf(request({ signal: controller.signal }))
    await new Promise<void>((resolve) => { setTimeout(resolve, 50) })
    controller.abort(new Error('caller stopped'))
    expect(await pending).toMatchObject({ code: 'ABORTED' })
  })

  it('wraps an unexpected SDK failure that published no result as a transport failure', async () => {
    script({ failWith: new Error('the CLI died') })
    expect(await failureOf(request())).toMatchObject({
      code: 'TRANSPORT',
      message: 'llm-claude-code: the query failed: the CLI died',
    })
  })

  it('reports caller cancellation as an abort', async () => {
    const controller = new AbortController()
    script({ messages: [partialMessage(), assistantMessage(textBlock('late')), successResult()], gapMs: 50 })
    const pending = failureOf(request({ signal: controller.signal }))
    await new Promise<void>((resolve) => { setTimeout(resolve, 10) })
    controller.abort(new Error('caller stopped'))
    expect(await pending).toMatchObject({ code: 'ABORTED' })
  })

  it('reports an installation that produced nothing as a timeout', async () => {
    script({ messages: [assistantMessage(textBlock('late')), successResult()], gapMs: 200 })
    const instance = adapter(routeConfig({ queryTimeoutMs: 20 }))
    expect(await failureOf(request(), instance)).toMatchObject({ code: 'TIMEOUT' })
  })

  it('keeps the query alive across partial events that arrive inside the idle interval', async () => {
    script({
      messages: [partialMessage(), partialMessage(), assistantMessage(textBlock('ok')), successResult()],
      gapMs: 20,
    })
    const instance = adapter(routeConfig({ queryTimeoutMs: 60 }))
    const chunks = await collect(instance.stream(request()))
    expect(chunks.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
  })
})

describe('session continuity', () => {
  const SESSION = SessionId('sess-1')

  /** Run one step and return the query's prompt and SDK session options. */
  async function step(
    instance: ClaudeCodeAdapter,
    overrides: Partial<GenerateOptions> = {},
  ): Promise<{ prompt: QueryPrompt; options: Options; chunks: StreamChunk[] }> {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    const chunks = await collect(instance.stream(request({ sessionId: SESSION, ...overrides })))
    const call = queryMock.mock.calls.at(-1)?.[0]
    if (call === undefined) throw new Error('the fixture ran no query')
    return { prompt: call.prompt, options: call.options, chunks }
  }

  it('resumes the product session it created and sends only the newest turn', async () => {
    const instance = adapter()
    const first = await step(instance, { messages: history(0) })
    expect(first.options.persistSession).toBe(true)
    expect(first.options.sessionId).toMatch(/^[0-9a-f-]{36}$/)
    expect(first.prompt).toContain('Answer the last turn of the conversation below.')

    const second = await step(instance, { messages: history(1) })
    expect(second.options.resume).toBe(first.options.sessionId)
    expect(second.options.persistSession).toBe(true)
    expect(second.options).not.toHaveProperty('sessionId')
    expect(second.prompt).toBe('<dsh-user>\nnext 0\n</dsh-user>\n')
    expect(second.prompt).not.toContain('start')
  })

  it('records the continuity of each step on the answer it delivered', async () => {
    const instance = adapter()
    const first = await step(instance, { messages: history(0) })
    const second = await step(instance, { messages: history(1) })

    expect(first.chunks.at(-1)).toMatchObject({
      type: 'finish',
      replayState: { continuity: 'fresh', fallback: 'no-record' },
    })
    expect(second.chunks.at(-1)).toMatchObject({
      type: 'finish',
      replayState: { continuity: 'resumed', productSessionId: first.options.sessionId },
    })
  })

  it('falls back to a fresh query and names why when the harness edited history', async () => {
    const instance = adapter()
    await step(instance, { messages: history(0) })
    await step(instance, { messages: history(1) })

    const compacted = await step(instance, {
      messages: [
        createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'summary' }] }),
        ...history(2).slice(1),
      ],
    })

    expect(compacted.options).not.toHaveProperty('resume')
    expect(compacted.prompt).toContain('summary')
    expect(compacted.chunks.at(-1)).toMatchObject({
      replayState: { continuity: 'fresh', fallback: 'prefix-changed' },
    })
  })

  it('starts a fresh query when a step retried the turn the product session already holds', async () => {
    const instance = adapter()
    await step(instance, { messages: history(0) })
    await step(instance, { messages: history(1) })
    const retried = await step(instance, { messages: history(0) })

    expect(retried.options).not.toHaveProperty('resume')
    expect(retried.chunks.at(-1)).toMatchObject({
      replayState: { continuity: 'fresh', fallback: 'history-rewound' },
    })
  })

  it('releases the product session of a step that delivered no answer', async () => {
    const instance = adapter()
    const first = await step(instance, { messages: history(0) })

    script({ failWith: new Error('the CLI died') })
    await failureOf(request({ sessionId: SESSION, messages: history(1) }), instance)
    expect(deleteSessionMock).toHaveBeenCalledWith(first.options.sessionId, { dir: process.cwd() })

    const next = await step(instance, { messages: history(2) })
    expect(next.options).not.toHaveProperty('resume')
  })

  it('releases the product session a first step created before it failed', async () => {
    const instance = adapter()
    script({ failWith: new Error('the CLI died') })
    await failureOf(request({ sessionId: SESSION, messages: history(0) }), instance)

    expect(deleteSessionMock).toHaveBeenCalledTimes(1)
    expect(deleteSessionMock.mock.calls[0]?.[0]).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('keeps a step that succeeded when the store refuses to release a transcript', async () => {
    deleteSessionMock.mockRejectedValueOnce(new Error('store refused'))
    const instance = adapter()
    await step(instance, { messages: history(0) })
    instance.dispose()
    await Promise.resolve()

    expect(deleteSessionMock).toHaveBeenCalledTimes(1)
  })

  it('never resumes and never persists under per-query continuity', async () => {
    const instance = adapter(routeConfig({ sessionContinuity: 'per-query' }))
    await step(instance, { messages: history(0) })
    const second = await step(instance, { messages: history(1) })

    expect(second.options.persistSession).toBe(false)
    expect(second.options).not.toHaveProperty('resume')
    expect(second.prompt).toContain('start')
    expect(second.chunks.at(-1)).toMatchObject({ replayState: { continuity: 'fresh' } })
    expect(deleteSessionMock).not.toHaveBeenCalled()
  })

  it('keeps a request with no session identity out of the resumable set', async () => {
    const instance = adapter()
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    const chunks = await collect(instance.stream(request({ messages: history(0) })))

    expect(capturedOptions?.persistSession).toBe(false)
    expect(chunks.at(-1)).toMatchObject({
      replayState: { continuity: 'fresh', fallback: 'no-session-id' },
    })
  })

  it('separates an auxiliary call from the conversation it belongs to', async () => {
    const instance = adapter()
    const conversation = await step(instance, { messages: history(0) })
    const auxiliary = await step(instance, { system: 'Name the session.', messages: history(1), purpose: 'session-title' })

    expect(auxiliary.options).not.toHaveProperty('resume')
    expect(auxiliary.options.sessionId).not.toBe(conversation.options.sessionId)
  })

  it('reads the conversation\'s product session for an auxiliary request that continues it, and leaves it as it is', async () => {
    const instance = adapter()
    const first = await step(instance, { messages: history(0) })
    const summary = await step(instance, { messages: history(1), purpose: 'compaction' })
    const next = await step(instance, { messages: history(1) })

    expect(summary.options).toMatchObject({ persistSession: false, resume: first.options.sessionId })
    expect(summary.prompt).toBe('<dsh-user>\nnext 0\n</dsh-user>\n')
    expect(summary.chunks.at(-1)).toMatchObject({ replayState: { continuity: 'resumed' } })
    expect(next.options).toMatchObject({ persistSession: true, resume: first.options.sessionId })
    expect(next.prompt).toBe('<dsh-user>\nnext 0\n</dsh-user>\n')
    expect(deleteSessionMock).not.toHaveBeenCalled()
  })

  it('leaves the conversation resumable when the auxiliary request that read it fails', async () => {
    const instance = adapter()
    const first = await step(instance, { messages: history(0) })
    script({ messages: [errorResult('error_during_execution')] })
    const failed = request({ sessionId: SESSION, messages: history(1), purpose: 'compaction' })
    expect(await failureOf(failed, instance)).toMatchObject({ code: 'PRODUCT_ERROR' })
    const next = await step(instance, { messages: history(1) })

    expect(next.options.resume).toBe(first.options.sessionId)
    expect(deleteSessionMock).not.toHaveBeenCalled()
  })

  it('releases every product session it created when the route unloads', async () => {
    const instance = adapter()
    const first = await step(instance, { messages: history(0) })
    instance.dispose()

    expect(deleteSessionMock).toHaveBeenCalledWith(first.options.sessionId, { dir: process.cwd() })
  })
})

describe('pictures in a session', () => {
  const SESSION = SessionId('sess-pictures')
  const chart = picture('chart')
  const photo = picture('photo')

  /** A user turn that shows one picture. */
  const shown = (one: Picture): Message => createUserMessage({
    source: { kind: 'user' },
    content: [{ type: 'text', text: 'look' }, { type: 'image', attachment: one.ref }],
  })

  /** What the last query was handed: the prompt string, or the blocks of its one user message. */
  async function sent(): Promise<unknown> {
    const prompt = queryMock.mock.calls.at(-1)?.[0].prompt
    if (prompt === undefined || typeof prompt === 'string') return prompt
    const messages: unknown[] = []
    for await (const message of prompt) messages.push(message.message.content)
    expect(messages).toHaveLength(1)
    return messages[0]
  }

  /** Run one step of the session and return its finish chunk and what its query was handed. */
  async function step(instance: ClaudeCodeAdapter, messages: Message[]): Promise<{ finish: StreamChunk | undefined; prompt: unknown }> {
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    const chunks = await collect(instance.stream(request({ sessionId: SESSION, messages })))
    return { finish: chunks.at(-1), prompt: await sent() }
  }

  const image = (one: Picture): unknown => ({
    type: 'image',
    source: { type: 'base64', media_type: 'image/png', data: Buffer.from(one.data).toString('base64') },
  })

  it('reach the query as blocks, and a resumed step reads and sends the new one alone', async () => {
    const { store, reads } = pictureStore(chart, photo)
    const instance = adapter(BASE_CONFIG, { attachments: () => store })
    const first = await step(instance, [shown(chart)])
    const second = await step(instance, [shown(chart), ...history(1).slice(1, 2), shown(photo)])
    const third = await step(instance, [
      shown(chart), ...history(1).slice(1, 2), shown(photo), ...history(1).slice(1),
    ])

    expect(first.prompt).toEqual([
      { type: 'text', text: expect.stringMatching(/<dsh-user>\nlook\n$/) as string },
      image(chart),
      { type: 'text', text: '</dsh-user>\n</dsh-conversation>\n' },
    ])
    expect(second.finish).toMatchObject({ replayState: { continuity: 'resumed' } })
    expect(second.prompt).toEqual([
      { type: 'text', text: '<dsh-user>\nlook\n' },
      image(photo),
      { type: 'text', text: '</dsh-user>\n' },
    ])
    expect(third.finish).toMatchObject({ replayState: { continuity: 'resumed' } })
    expect(third.prompt).toBe('<dsh-user>\nnext 0\n</dsh-user>\n')
    expect(reads).toEqual([chart.ref.attachmentId, photo.ref.attachmentId])
  })

  it('send the whole conversation again when an earlier one is not the picture the product session holds', async () => {
    const { store } = pictureStore(chart, photo)
    const instance = adapter(BASE_CONFIG, { attachments: () => store })
    await step(instance, [shown(chart)])
    const second = await step(instance, [shown(photo), ...history(1).slice(1)])

    expect(second.finish).toMatchObject({ replayState: { continuity: 'fresh', fallback: 'prefix-changed' } })
    expect(second.prompt).toContainEqual(image(photo))
  })

  it('fail the step before any query when one is missing, and the product session stays resumable', async () => {
    const { store } = pictureStore(chart)
    const instance = adapter(BASE_CONFIG, { attachments: () => store })
    await step(instance, [shown(chart)])
    queryMock.mockClear()

    const missing = [shown(chart), ...history(1).slice(1, 2), shown(photo)]
    expect(await failureOf(request({ sessionId: SESSION, messages: missing }), instance)).toMatchObject({ code: 'ATTACHMENT_NOT_FOUND' })
    expect(queryMock).not.toHaveBeenCalled()
    expect(deleteSessionMock).not.toHaveBeenCalled()

    const next = await step(instance, [shown(chart), ...history(1).slice(1)])
    expect(next.finish).toMatchObject({ replayState: { continuity: 'resumed' } })
  })
})

describe('a step with more pictures than the service looks back over', () => {
  const SESSION = SessionId('sess-stages')
  const pictures = Array.from({ length: 20 }, (_, index) => picture(`picture ${index}`))
  const { store } = pictureStore(...pictures)

  /** One query as it was asked: how many blocks it sent, and whether the product session kept it. */
  interface Asked {
    readonly blocks: number
    readonly last: string
    readonly kept: boolean | undefined
    readonly resume: string | undefined
  }

  /** The start of an answer, after which the service can find what the request stored. */
  const answerStart = (cacheWrite: number): SDKMessage => ({
    type: 'stream_event',
    event: { type: 'message_start', message: { usage: usage({ cache_creation_input_tokens: cacheWrite }) } },
    parent_tool_use_id: null,
    uuid: 'p1',
    session_id: 's1',
  } as unknown as SDKMessage)

  const interrupts = vi.fn<() => Promise<undefined>>()

  /** Play an installation that answers, and ends an answer early when it is interrupted. */
  function play(stage: (asked: Asked) => Error | undefined = () => undefined): Asked[] {
    const seen: Asked[] = []
    queryMock.mockImplementation(({ prompt, options }) => {
      let interrupted = false
      const published = (async function* (): AsyncGenerator<SDKMessage> {
        const content = typeof prompt === 'string' ? [{ type: 'text' }] : []
        if (typeof prompt !== 'string') for await (const message of prompt) content.push(...message.message.content as { type: string }[])
        const asked = { blocks: content.length, last: content.at(-1)?.type ?? '', kept: options.persistSession, resume: options.resume }
        seen.push(asked)
        const failure = stage(asked)
        if (failure !== undefined) throw failure
        yield answerStart(100 * seen.length)
        // What was asked of the installation meanwhile takes effect.
        await new Promise((resolve) => { setImmediate(resolve) })
        if (options.abortController?.signal.aborted === true) throw new Error('the process is gone')
        if (interrupted) {
          yield errorResult('error_during_execution')
          throw new Error('the answer was interrupted')
        }
        yield assistantMessage(toolUseBlock('mcp__dsh__bash', { command: 'ls' }), toolUseBlock('mcp__dsh__bash', { command: 'pwd' }))
        yield errorResult('error_max_turns')
      })()
      return {
        [Symbol.asyncIterator]: () => published,
        close: () => {},
        interrupt: async () => {
          await interrupts()
          interrupted = true
        },
      } as unknown as Query
    })
    return seen
  }

  /** The conversation up to a step whose results show the first `count` pictures. */
  function results(count: number): Message[] {
    return [
      ...history(1).slice(0, 2),
      ...pictures.slice(0, count).map((one, index) => createToolResultMessage({
        callId: CallId(`call-${index}`),
        isError: false,
        content: [{ type: 'text', text: `${index}.png` }, { type: 'image', attachment: one.ref }],
      })),
    ]
  }

  const route = (): ClaudeCodeAdapter => adapter(BASE_CONFIG, { attachments: () => store })
  const ask = (instance: ClaudeCodeAdapter, overrides: Partial<GenerateOptions>): Promise<StreamChunk[]> =>
    collect(instance.stream(request({ sessionId: SESSION, tools: [BASH_TOOL], ...overrides })))

  beforeEach(() => { interrupts.mockReset().mockResolvedValue(undefined) })

  it('stores the beginning first, in queries that are not kept and stop when the answer begins', async () => {
    const asked = play()
    const instance = route()
    await ask(instance, { messages: history(0) })
    const chunks = await ask(instance, { messages: results(20) })

    const [first, ...step] = asked
    expect(first).toMatchObject({ blocks: 1, kept: true })
    // The answer before put its two calls and their results, two blocks, in front of the message.
    expect(step.map(({ blocks, last, kept }) => ({ blocks, last, kept }))).toEqual([
      { blocks: 16, last: 'image', kept: false },
      { blocks: 34, last: 'image', kept: false },
      { blocks: 40, last: 'image', kept: false },
      { blocks: 41, last: 'text', kept: true },
    ])
    expect(new Set(step.map(one => one.resume)).size).toBe(1)
    expect(interrupts).toHaveBeenCalledTimes(3)
    const stored = (cacheWriteTokens: number): unknown => ({ inputTokens: 11, outputTokens: 7, cacheReadTokens: 3, cacheWriteTokens })
    expect(chunks.at(-1)).toMatchObject({
      replayState: { continuity: 'resumed', prefixUsage: [stored(200), stored(300), stored(400)] },
    })
    // The step's usage measures the conversation, so the stages stay out of it.
    expect(chunks.find(chunk => chunk.type === 'usage')).toMatchObject({ usage: { cacheWriteTokens: 2 } })
  })

  it('sends a step within reach, and a first step whatever it shows, in one query', async () => {
    const asked = play()
    const instance = route()
    await ask(instance, { messages: results(20).slice(2) })
    await ask(instance, { messages: history(0), sessionId: SessionId('other') })
    const chunks = await ask(instance, { messages: results(5), sessionId: SessionId('other') })

    expect(asked.map(one => one.blocks)).toEqual([41, 1, 11])
    expect(interrupts).not.toHaveBeenCalled()
    expect(chunks.at(-1)).not.toMatchObject({ replayState: { prefixUsage: expect.anything() as unknown } })
  })

  it('stores a long message of an auxiliary request too, whose query gets no lines about its pictures', async () => {
    const asked = play()
    const instance = route()
    await ask(instance, { messages: history(0) })
    await ask(instance, { messages: results(9), purpose: 'compaction' })

    expect(asked.map(one => [one.blocks, one.kept])).toEqual([[1, true], [16, false], [19, false]])
  })

  it('goes on with the step when a stage fails, and stops storing', async () => {
    const asked = play(one => one.kept === false ? new Error('stage failure') : undefined)
    const instance = route()
    await ask(instance, { messages: history(0) })
    const chunks = await ask(instance, { messages: results(20) })

    expect(asked.map(one => one.blocks)).toEqual([1, 16, 41])
    expect(chunks.at(-1)).toMatchObject({ reason: { kind: 'tool-calls' }, replayState: { continuity: 'resumed' } })
  })

  it('ends the process of an installation that can no longer be interrupted, whose part is stored all the same', async () => {
    interrupts.mockRejectedValue(new Error('the input is closed'))
    const asked = play()
    const instance = route()
    await ask(instance, { messages: history(0) })
    const chunks = await ask(instance, { messages: results(20) })

    expect(asked.map(one => one.blocks)).toEqual([1, 16, 34, 40, 41])
    expect(chunks.at(-1)).toMatchObject({ replayState: { continuity: 'resumed', prefixUsage: [{}, {}, {}] } })
  })

  it('ends the step when the caller cancels during a stage', async () => {
    const controller = new AbortController()
    const asked = play((one) => {
      if (one.kept === false) controller.abort(new Error('stopped'))
      return undefined
    })
    const instance = route()
    await ask(instance, { messages: history(0) })

    const cancelled = request({ sessionId: SESSION, tools: [BASH_TOOL], messages: results(8), signal: controller.signal })
    expect(await failureOf(cancelled, instance)).toMatchObject({ code: 'ABORTED' })
    expect(asked.map(one => one.blocks)).toEqual([1, 16])

    // The stage was not kept, so the product session still holds the conversation and nothing else.
    expect(deleteSessionMock).not.toHaveBeenCalled()
    const next = await ask(instance, { messages: results(1) })
    expect(next.at(-1)).toMatchObject({ replayState: { continuity: 'resumed' } })
  })
})

describe('the context window of a model', () => {
  /** The window the route resolves for its one model. */
  const windowOf = async (instance: ClaudeCodeAdapter): Promise<number | undefined> =>
    (await instance.resolveModel('claude-code', 'default')).context?.contextWindow

  /** Answer one request as a model whose window the result reports. */
  async function answered(instance: ClaudeCodeAdapter, model: string, contextWindow: number): Promise<void> {
    script({
      messages: [
        attributedMessage({ uuid: 'a1', responseId: 'm1', model }, textBlock('ok')),
        successResult({ modelUsage: { [model]: { contextWindow } } } as unknown as Partial<SDKResultMessage>),
      ],
    })
    await collect(instance.stream(request()))
  }

  it('is the one the installation reports from the first answer on, which the log says once', async () => {
    const notice = vi.fn<(text: string) => void>()
    const instance = adapter(BASE_CONFIG, { notice })
    expect(await windowOf(instance)).toBe(200_000)
    await answered(instance, 'first-model', 1_000_000)
    await answered(instance, 'first-model', 1_000_000)

    expect(await windowOf(instance)).toBe(1_000_000)
    expect(notice.mock.calls).toEqual([[
      'llm-claude-code: the installation reports a context window of 1000000 tokens for first-model;'
      + ' claude-code/default is configured with 200000 and uses the reported one from now on',
    ]])
  })

  it('is the smallest one while several models answer for the entry, as after a declined request', async () => {
    const instance = adapter()
    await answered(instance, 'first-model', 1_000_000)
    await answered(instance, 'second-model', 400_000)
    await answered(instance, 'first-model', 1_000_000)

    expect(await windowOf(instance)).toBe(400_000)
  })

  it('stays the configured one, without a word, when the report agrees with it or is missing', async () => {
    const notice = vi.fn<(text: string) => void>()
    const instance = adapter(BASE_CONFIG, { notice })
    await answered(instance, 'first-model', 200_000)
    script({ messages: [assistantMessage(textBlock('ok')), successResult()] })
    await collect(instance.stream(request()))

    expect(await windowOf(instance)).toBe(200_000)
    expect(notice).not.toHaveBeenCalled()
  })

  it('becomes known for an entry whose window the operator left out', async () => {
    const notice = vi.fn<(text: string) => void>()
    const instance = adapter(routeConfig({ models: [{ id: 'default' }] }), { notice })
    expect(await windowOf(instance)).toBeUndefined()
    await answered(instance, 'first-model', 1_000_000)

    expect(await windowOf(instance)).toBe(1_000_000)
    expect(notice).toHaveBeenCalledWith(expect.stringContaining('is configured with none'))
  })
})

describe('a model that declined a request', () => {
  const ROUTE = { provider: 'claude-code', model: 'default' }
  const CONFIG = routeConfig({ models: [{ id: 'default', productModel: 'first-model' }, { id: 'fast', productModel: 'fast-model' }] })
  const SWITCH = { ...ROUTE, from: 'first-model', to: 'second-model', reason: DECLINED_NOTICE }

  /** An answer of one model, in the attribution the installation gives it. */
  const answerBy = (model: string, ...content: readonly unknown[]): SDKMessage =>
    attributedMessage({ uuid: `a-${model}`, responseId: `m-${model}`, model }, ...content.length === 0 ? [textBlock('ok')] : content)

  /** The stream of a query whose first model declined and whose second one answered. */
  const declinedThenAnswered = (): SDKMessage[] => [declinedReport(), answerBy('second-model'), successResult()]

  /** A route whose requests all belong to one session. */
  function routeOver(session: Session): ClaudeCodeAdapter {
    return adapter(CONFIG, { log: () => session })
  }

  /** Run one step over a scripted query and return the model it asked and its chunks. */
  async function step(
    instance: ClaudeCodeAdapter,
    messages: readonly SDKMessage[],
    overrides: Partial<GenerateOptions> = {},
  ): Promise<{ asked: string | undefined; chunks: StreamChunk[] }> {
    script({ messages })
    const chunks = await collect(instance.stream(request({ sessionId: SessionId('s'), ...overrides })))
    return { asked: capturedOptions?.model, chunks }
  }

  /** The changes a session's log holds. */
  const switches = (session: Session): unknown[] =>
    session.events.filter(event => event.type === 'request/model-switch').map(event => event.data)

  it('is asked no more in the session: the change is logged once and every later query asks the other model', async () => {
    const session = Session.create(SessionId('s'))
    const instance = routeOver(session)

    const first = await step(instance, declinedThenAnswered(), { messages: history(0) })
    const second = await step(instance, [answerBy('second-model'), successResult()], { messages: history(1) })
    const third = await step(instance, [answerBy('second-model'), successResult()], { messages: history(2) })

    expect([first.asked, second.asked, third.asked]).toEqual(['first-model', 'second-model', 'second-model'])
    expect(switches(session)).toEqual([SWITCH])
    // The product session goes on: only the model differs.
    expect(capturedOptions?.resume).toBeDefined()
    for (const { chunks } of [first, second, third]) {
      expect(chunks.at(-1)).toMatchObject({ type: 'finish', replayState: { answeredBy: 'second-model' } })
    }
  })

  it('stays out of a session resumed in another process, and of one whose history was compacted away', async () => {
    const before = Session.create(SessionId('s'))
    await step(routeOver(before), declinedThenAnswered())

    const resumed = Session.create(SessionId('s'), before.events)
    const { asked } = await step(routeOver(resumed), [answerBy('second-model'), successResult()], { messages: history(0) })

    expect(asked).toBe('second-model')
    expect(switches(resumed)).toEqual([SWITCH])
  })

  it('is not asked again by the retry when the answer after the change failed', async () => {
    const session = Session.create(SessionId('s'))
    const instance = routeOver(session)
    script({ messages: [declinedReport()], failWith: new Error('the CLI died') })
    expect(await failureOf(request({ sessionId: SessionId('s') }), instance)).toMatchObject({ code: 'TRANSPORT' })

    const { asked } = await step(instance, [answerBy('second-model'), successResult()])
    expect(asked).toBe('second-model')
  })

  it('is followed through a second change when the other model declines too', async () => {
    const session = Session.create(SessionId('s'))
    const instance = routeOver(session)
    await step(instance, declinedThenAnswered())
    await step(instance, [
      declinedReport({ original_model: 'second-model', fallback_model: 'third-model' }),
      answerBy('third-model'),
      successResult(),
    ])

    const { asked } = await step(instance, [answerBy('third-model'), successResult()])
    expect(asked).toBe('third-model')
    expect(switches(session)).toEqual([SWITCH, { ...SWITCH, from: 'second-model', to: 'third-model' }])
  })

  it('is logged once when a request already under way is declined as well', async () => {
    const session = Session.create(SessionId('s'))
    const instance = routeOver(session)
    script({ messages: declinedThenAnswered(), gapMs: 5 })
    await Promise.all([
      collect(instance.stream(request({ sessionId: SessionId('s') }))),
      collect(instance.stream(request({ sessionId: SessionId('s'), purpose: 'session-title' }))),
    ])
    expect(switches(session)).toEqual([SWITCH])
  })

  it('leaves the other models of the catalog as they are', async () => {
    const session = Session.create(SessionId('s'))
    const instance = routeOver(session)
    await step(instance, declinedThenAnswered())
    const { asked } = await step(instance, [answerBy('fast-model'), successResult()], { model: 'fast' })
    expect(asked).toBe('fast-model')
  })

  it.each<[string, readonly SDKMessage[]]>([
    ['overloaded', [overloadedReport()]],
    ['rate limited', [rateLimitEvent({ status: 'allowed_warning' })]],
    ['declined in an answer outside the main conversation', [declinedReport({ scope: 'local' })]],
  ])('is not replaced for being %s', async (_case, reports) => {
    const session = Session.create(SessionId('s'))
    const instance = routeOver(session)
    const first = await step(instance, [...reports, answerBy('second-model'), successResult()])
    const second = await step(instance, [answerBy('first-model'), successResult()])

    expect([first.asked, second.asked]).toEqual(['first-model', 'first-model'])
    expect(switches(session)).toEqual([])
    // The log still says which model wrote that one answer.
    expect(first.chunks.at(-1)).toMatchObject({ replayState: { answeredBy: 'second-model' } })
  })

  it('is asked again by the next request that names no session, whose answer still names its author', async () => {
    const instance = adapter(CONFIG)
    const first = await step(instance, declinedThenAnswered(), { sessionId: undefined as never })
    const second = await step(instance, [answerBy('first-model'), successResult()], { sessionId: undefined as never })

    expect([first.asked, second.asked]).toEqual(['first-model', 'first-model'])
    expect(first.chunks.at(-1)).toMatchObject({ replayState: { answeredBy: 'second-model' } })
  })

  it('hands the agent loop none of the calls or text it published before declining', async () => {
    const call = (command: string): unknown => toolUseBlock('mcp__dsh__bash', { command })
    const { chunks } = await step(routeOver(Session.create(SessionId('s'))), [
      attributedMessage({ uuid: 'u1', responseId: 'm1', model: 'first-model' }, textBlock('half'), call('declined once')),
      declinedNote('m1'),
      attributedMessage({ uuid: 'u2', responseId: 'm2', model: 'first-model' }, call('declined twice')),
      declinedReport({ retracted_message_uuids: ['u2'] }),
      attributedMessage({ uuid: 'u3', responseId: 'm3', model: 'second-model', supersedes: ['u2'] }, call('ls')),
      errorResult('error_max_turns', ['Reached maximum number of turns (1)']),
    ], { tools: [BASH_TOOL] })
    const assembler = new BlockAssembler()
    for (const chunk of chunks) assembler.push(chunk)

    expect(assembler.blocks()).toEqual([{ type: 'tool-call', id: 'r1-0', name: 'bash', arguments: '{"command":"ls"}' }])
  })

  it('ends the request in a failure the retry policy does not repeat when no other model answers', async () => {
    const session = Session.create(SessionId('s'))
    const instance = routeOver(session)
    script({
      messages: [
        declinedReport(),
        assistantMessage(textBlock("API Error: second-model's safeguards flagged this message.")),
        successResult({ is_error: true, stop_reason: 'refusal', result: "API Error: second-model's safeguards flagged this message." }),
      ],
      failWith: new Error('Claude Code returned an error result'),
    })
    const failure = await failureOf(request({ sessionId: SessionId('s') }), instance)

    expect(failure).toMatchObject({ code: 'REFUSAL' })
    expect((failure as Error).message).toContain("second-model's safeguards flagged this message.")
    expect(instance.providerRetryPolicy('claude-code'))
      .toMatchObject({ mode: 'normal', retryableCodes: expect.not.arrayContaining(['REFUSAL']) as string[] })
    // The first change still holds for whatever the user asks next.
    expect(switches(session)).toEqual([SWITCH])
  })
})

describe('catalog and route metadata', () => {
  it('describes the route and its declared models', async () => {
    const instance = adapter(routeConfig({
      displayName: 'Claude Code',
      models: [{ id: 'default', name: 'Installation default', description: 'the configured one' }],
    }))
    expect(instance.providerInfo('claude-code')).toEqual({ id: 'claude-code', name: 'Claude Code' })
    expect(instance.providerRetryPolicy('claude-code')).toMatchObject({ mode: 'normal' })
    expect(await instance.listModels('claude-code')).toEqual([{
      provider: 'claude-code',
      id: 'default',
      name: 'Installation default',
      description: 'the configured one',
      inputModalities: ['text', 'image'],
    }])
  })

  it('resolves the exact route with its declared capacity and refuses an undeclared model', async () => {
    const instance = adapter()
    expect(await instance.resolveModel('claude-code', 'default')).toEqual({
      provider: 'claude-code',
      id: 'default',
      name: 'Installation default',
      inputModalities: ['text', 'image'],
      context: { contextWindow: 200_000 },
    })
    await expect(instance.resolveModel('claude-code', 'other'))
      .rejects.toMatchObject({ code: 'UNKNOWN_MODEL' })
  })

  it('resolves a model whose capacity the operator did not declare', async () => {
    const instance = adapter(routeConfig({ models: [{ id: 'default' }] }))
    expect(await instance.resolveModel('claude-code', 'default')).toEqual({
      provider: 'claude-code',
      id: 'default',
      name: 'default',
      inputModalities: ['text', 'image'],
    })
  })
})

describe('claudeQueryOptions', () => {
  it('hands the SDK spawn request to the shared owner and returns the managed view', () => {
    const child = fakeChild()
    const rendered = { systemPrompt: 'system', prompt: 'prompt' }
    const options = claudeQueryOptions({
      options: resolveAdapterOptions(BASE_CONFIG),
      model: { id: 'default' },
      plan: { kind: 'fresh', productSessionId: 'p1', cwd: '/workspace', fallback: undefined, continuable: false, rendered },
      offer: undefined,
      executable: '/usr/bin/claude',
      controller: new AbortController(),
      spawn: (spec) => {
        spawnCalls.push(spec)
        return child.handle
      },
      capture: () => {},
    })

    const managed = options.spawnClaudeCodeProcess?.({
      command: '/usr/bin/claude',
      args: ['--print'],
      cwd: '/workspace',
      env: { PATH: '/usr/bin' },
    } as never)
    expect(managed?.stdout).toBe(child.stdout)
    expect(spawnCalls[0]?.argv).toEqual(['/usr/bin/claude', '--print'])
    expect(options.cwd).toBe('/workspace')
  })
})

describe('disposeQuery', () => {
  it('closes the query and proves the process tree is gone', async () => {
    const child = fakeChild()
    await disposeQuery({ close: closes }, child.handle)
    expect(closes).toHaveBeenCalledTimes(1)
    expect(child.terminate).toHaveBeenCalledTimes(1)
  })

  it('releases the offered tool server with the query', async () => {
    const close = vi.fn(() => Promise.resolve())
    await disposeQuery(undefined, undefined, { close })
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('reports a tool server that refused to close', async () => {
    await expect(disposeQuery(undefined, undefined, {
      close: () => Promise.reject(new Error('transport stuck')),
    })).rejects.toThrow('transport stuck')
  })

  it('skips a handle that never held a process', async () => {
    const child = fakeChild({ pid: 0 })
    await disposeQuery(undefined, child.handle)
    expect(child.terminate).not.toHaveBeenCalled()
  })

  it('reports a single teardown failure as itself', async () => {
    const child = fakeChild({ waitForExitError: new Error('still running') })
    await expect(disposeQuery(undefined, child.handle)).rejects.toThrow('still running')
  })

  it('aggregates a failed close with a failed process teardown', async () => {
    const child = fakeChild({ waitForExitError: new Error('still running') })
    await expect(disposeQuery(
      { close: () => { throw new Error('close refused') } },
      child.handle,
    )).rejects.toThrow(AggregateError)
  })
})

describe('the plugin on a real context', () => {
  /** The route mounted beside the real seam, subprocess stub, and session store, with one scripted reply. */
  async function mounted(): Promise<{ ctx: Context; dispose: () => Promise<void> }> {
    const child = fakeChild()
    StubSubprocess.child = child.handle
    script({ messages: [assistantMessage(textBlock('through the seam')), successResult()], child })
    const ctx = new Context()
    await ctx.plugin(LlmRuntime)
    await ctx.plugin(StubSubprocess)
    await ctx.plugin(SessionStore)
    const fiber = await ctx.plugin(LlmClaudeCode, BASE_CONFIG)
    return {
      ctx,
      dispose: async () => {
        await fiber.dispose()
        expect(ctx.llm.listProviders()).toEqual([])
        await ctx.fiber.dispose()
      },
    }
  }

  it('registers the configured route and serves a request through ctx.llm', async () => {
    const { ctx, dispose } = await mounted()

    expect(ctx.llm.listProviders()).toEqual([{ id: 'claude-code', name: 'claude-code' }])
    const chunks = await collect(ctx.llm.stream(request()))
    expect(chunks).toContainEqual({ type: 'text-delta', index: 0, text: 'through the seam' })
    expect(StubSubprocess.spawned).toHaveLength(1)
    // A request that names no session runs where the harness process does.
    expect(capturedOptions?.cwd).toBe(process.cwd())

    await dispose()
  })

  it('runs a session\'s query in the working directory its header records', async () => {
    const { ctx, dispose } = await mounted()
    const session = ctx.sessions.create(SessionId('with-cwd'), { meta: { cwd: WORKSPACE } })

    await collect(ctx.llm.stream(request({ sessionId: session.id })))
    expect(capturedOptions?.cwd).toBe(WORKSPACE)

    await dispose()
  })

  it('runs a session that records no directory where the harness process does', async () => {
    const { ctx, dispose } = await mounted()
    const session = ctx.sessions.create(SessionId('without-cwd'))

    await collect(ctx.llm.stream(request({ sessionId: session.id })))
    expect(capturedOptions?.cwd).toBe(process.cwd())

    await dispose()
  })

  it('keeps the model a session was changed to in that session\'s log', async () => {
    const { ctx, dispose } = await mounted()
    const session = ctx.sessions.create(SessionId('declined'))
    const child = fakeChild()
    script({ messages: [declinedReport(), assistantMessage(textBlock('ok')), successResult()], child })
    await collect(ctx.llm.stream(request({ sessionId: session.id })))
    script({ messages: [assistantMessage(textBlock('ok')), successResult()], child })
    await collect(ctx.llm.stream(request({ sessionId: session.id })))

    expect(capturedOptions?.model).toBe('second-model')
    expect(session.events.at(-1)).toMatchObject({
      type: 'request/model-switch',
      data: { provider: 'claude-code', model: 'default', from: 'first-model', to: 'second-model' },
    })

    await dispose()
  })

  it('reads pictures from the attachment service mounted beside it, and codes a missing one for the agent loop', async () => {
    const { ctx, dispose } = await mounted()
    const chart = picture('chart')
    const messages = [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'image', attachment: chart.ref }] })]
    const finish = async (): Promise<StreamChunk | undefined> => (await collect(ctx.llm.stream(request({ messages })))).at(-1)
    const { store } = pictureStore()

    // The composition mounts no store: nothing holds the picture.
    expect(await finish()).toMatchObject({ reason: { kind: 'error', failure: { code: 'UNSUPPORTED_CONTENT' } } })

    /** The mounted service, whose reads this case scripts. */
    class ScriptedStore extends AttachmentStore {
      static read: PictureStore['readImage'] = ref => store.readImage(ref)
      readonly imageLimits = undefined as never
      validateImage(): Promise<void> { return Promise.resolve() }
      saveImage(): Promise<never> { return Promise.reject(new Error('this case saves no picture')) }
      readImage(ref: ImageAttachmentRef): Promise<StoredImageAttachment> { return ScriptedStore.read(ref) }
    }
    await ctx.plugin(ScriptedStore)
    expect(await finish()).toMatchObject({ reason: { kind: 'error', failure: { code: 'ATTACHMENT_NOT_FOUND' } } })
    expect(queryMock).not.toHaveBeenCalled()

    ScriptedStore.read = ref => pictureStore(chart).store.readImage(ref)
    expect(await finish()).toMatchObject({ reason: { kind: 'stop' } })

    await dispose()
  })

  it('tells the seam and the process log the window the installation reports', async () => {
    const { ctx, dispose } = await mounted()
    const info = vi.spyOn(ctx.logger, 'info')
    const window = async (): Promise<number | undefined> =>
      (await ctx.llm.resolveModelInfo('claude-code', 'default')).context?.contextWindow
    expect(await window()).toBe(200_000)

    script({
      messages: [
        attributedMessage({ uuid: 'a1', responseId: 'm1', model: 'first-model' }, textBlock('ok')),
        successResult({ modelUsage: { 'first-model': { contextWindow: 1_000_000 } } } as unknown as Partial<SDKResultMessage>),
      ],
    })
    await collect(ctx.llm.stream(request()))
    expect(await window()).toBe(1_000_000)
    expect(info).toHaveBeenCalledWith(expect.stringContaining('a context window of 1000000 tokens for first-model'))

    await dispose()
  })

  it('refuses a request naming a session the store does not hold, before any query', async () => {
    const { ctx, dispose } = await mounted()

    const chunks = await collect(ctx.llm.stream(request({ sessionId: SessionId('ghost') })))
    expect(chunks.at(-1)).toMatchObject({
      type: 'finish',
      reason: { kind: 'error', failure: { code: LlmClaudeCode.UNKNOWN_SESSION_CODE } },
    })
    expect(queryMock).not.toHaveBeenCalled()

    await dispose()
  })

  it('keeps the Loader namespace and the package-owned empty invariant', async () => {
    expect('default' in LlmClaudeCode).toBe(false)
    expect(LlmClaudeCode.name).toBe('llm-claude-code')
    expect(LlmClaudeCode.inject).toEqual(['llm', 'subprocess', 'sessions'])

    const dispose = vi.fn()
    const register = vi.fn((_packageName: string, _installer: InvariantInstaller) => dispose)
    const ctx = { invariants: { register } } as unknown as Context
    await expect(invariant.apply(ctx)).resolves.toBe(dispose)
    expect(register).toHaveBeenCalledWith('@deepseek-ai/dsh-llm-claude-code', expect.any(Function))
    const install = register.mock.calls[0]![1]
    await install(new Context(), (message) => { throw new Error(message) })
    expect(invariant.name).toBe('llm-claude-code-invariant')
    expect(invariant.inject).toEqual(['invariants'])
  })
})
