/**
 * Shared builders for this package's suites: product results, token usage, and
 * a fake managed child. Lives outside the `*.spec.ts` pattern so importing it
 * never re-registers another file's tests.
 */

import { createHash } from 'node:crypto'
import { PassThrough } from 'node:stream'
import { vi, type Mock } from 'vitest'
import { AttachmentError, AttachmentId } from '@deepseek-ai/dsh-attachment'
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import type {
  NonNullableUsage,
  SDKAssistantMessage,
  SDKMessage,
  SDKModelRefusalFallbackMessage,
  SDKRateLimitInfo,
  SDKResultMessage,
} from '@anthropic-ai/claude-agent-sdk'
import { createAssistantMessage, createToolResultMessage, createUserMessage } from '@deepseek-ai/dsh-llm'
import { CallId } from '@deepseek-ai/dsh-llm'
import type { GenerateOptions, Message, ToolSchema } from '@deepseek-ai/dsh-llm'
import type { SubprocessHandle, SubprocessOutcome } from '@deepseek-ai/dsh-subprocess'
import type { Config } from '../src/config.ts'
import type { PictureStore } from '../src/prompt.ts'

/** Route config every suite starts from; suites override one field at a time. */
export const BASE_CONFIG = {
  provider: 'claude-code',
  models: [{ id: 'default', name: 'Installation default', contextWindow: 200_000 }],
} satisfies Config

/** The one tool the suites offer, with the JSON Schema the model must read verbatim. */
export const BASH_TOOL: ToolSchema = {
  name: 'bash',
  description: 'Run a shell command.',
  parameters: { type: 'object', properties: { command: { type: 'string' } } },
}

/**
 * The base route config with one or more fields replaced.
 * @param overrides - fields this case changes.
 * @returns a complete route config.
 */
export function routeConfig(overrides: Partial<Config> = {}): Config {
  return { ...BASE_CONFIG, ...overrides }
}

/** Token accounting with every counter present. */
export function usage(overrides: Partial<NonNullableUsage> = {}): NonNullableUsage {
  return {
    input_tokens: 11,
    output_tokens: 7,
    cache_read_input_tokens: 3,
    cache_creation_input_tokens: 2,
    ...overrides,
  } as NonNullableUsage
}

/** A successful product result: the query ended with the reply it published. */
export function successResult(overrides: Partial<SDKResultMessage> = {}): SDKResultMessage {
  return {
    type: 'result',
    subtype: 'success',
    is_error: false,
    result: 'done',
    stop_reason: 'end_turn',
    uuid: 'r1',
    session_id: 's1',
    usage: usage(),
    ...overrides,
  } as SDKResultMessage
}

/**
 * The notice the product's result carried for every query of the run that hit
 * the subscription's session limit on 2026-09-27, verbatim from its logs.
 */
export const USAGE_LIMIT_NOTICE = "You've hit your session limit · resets 8:20pm (UTC)"

/**
 * The product's result for a query its subscription's usage limit refused, as
 * the route logged it: a successful subtype the product marked failed, whose
 * terminal reason names the API, whose stop reason is the answer's, and whose
 * text is the notice.
 */
export function usageLimitResult(overrides: Partial<SDKResultMessage> = {}): SDKResultMessage {
  return successResult({
    is_error: true,
    terminal_reason: 'api_error',
    stop_reason: 'stop_sequence',
    result: USAGE_LIMIT_NOTICE,
    ...overrides,
  })
}

/** One rate-limit event, which the installation publishes when its usage state changes. */
export function rateLimitEvent(info: SDKRateLimitInfo): SDKMessage {
  return { type: 'rate_limit_event', rate_limit_info: info, uuid: 'l1', session_id: 's1' } as unknown as SDKMessage
}

/**
 * The product's words for a request a model declined, as its report carries
 * them; the model names are this suite's own.
 */
export const DECLINED_NOTICE = "first-model's safeguards flagged this message. Switched to second-model.\n\nDetails: `[cyber]`"

/**
 * The product's report that `first-model` declined a request and
 * `second-model` answers the session from here on, field for field as the
 * installation publishes it, `scope` included, which the pinned SDK's types do
 * not name.
 */
export function declinedReport(
  overrides: Partial<SDKModelRefusalFallbackMessage> & { readonly scope?: string } = {},
): SDKMessage {
  return {
    type: 'system',
    subtype: 'model_refusal_fallback',
    trigger: 'refusal',
    direction: 'retry',
    scope: 'session',
    original_model: 'first-model',
    fallback_model: 'second-model',
    request_id: null,
    api_refusal_category: 'cyber',
    api_refusal_explanation: null,
    retracted_message_uuids: [],
    refused_user_message_uuid: null,
    content: DECLINED_NOTICE,
    uuid: 'd1',
    session_id: 's1',
    ...overrides,
  } as SDKMessage
}

/**
 * The product's report that a model is overloaded and another one answers this
 * turn, after which it asks the first one again. Not part of the SDK's public
 * message union.
 */
export function overloadedReport(): SDKMessage {
  return {
    type: 'system',
    subtype: 'model_fallback',
    trigger: 'overloaded',
    original_model: 'first-model',
    fallback_model: 'second-model',
    content: 'Switched to second-model due to high demand for first-model',
    uuid: 'o1',
    session_id: 's1',
  } as unknown as SDKMessage
}

/**
 * The note the product adds after a declined response before it asks once
 * more, naming that response by its API message id.
 */
export function declinedNote(responseId: string): SDKMessage {
  return {
    type: 'user',
    message: { role: 'user', content: [{ type: 'text', text: 'Your response above was stopped.' }] },
    parent_tool_use_id: null,
    isSynthetic: true,
    refused_message_id: responseId,
    uuid: 'n1',
    session_id: 's1',
  } as unknown as SDKMessage
}

/** Which model wrote one assistant message, in which API response, and what it replaces. */
export interface Attribution {
  readonly uuid: string
  readonly responseId: string
  readonly model: string
  readonly supersedes?: readonly string[]
}

/** One assistant message with the attribution the installation publishes. */
export function attributedMessage(by: Attribution, ...content: readonly unknown[]): SDKAssistantMessage {
  return {
    type: 'assistant',
    message: { id: by.responseId, model: by.model, role: 'assistant', type: 'message', content, usage: usage() },
    parent_tool_use_id: null,
    uuid: by.uuid,
    session_id: 's1',
    ...by.supersedes === undefined ? {} : { supersedes: by.supersedes },
  } as unknown as SDKAssistantMessage
}

/** One assistant message of the query, carrying the blocks the API delivered. */
export function assistantMessage(...content: readonly unknown[]): SDKAssistantMessage {
  return {
    type: 'assistant',
    message: { role: 'assistant', type: 'message', content, usage: usage() },
    parent_tool_use_id: null,
    uuid: 'a1',
    session_id: 's1',
  } as unknown as SDKAssistantMessage
}

/** A text block of an assistant message. */
export function textBlock(text: string): unknown {
  return { type: 'text', text }
}

/** A `tool_use` block: the name as the product qualifies it, the input already parsed. */
export function toolUseBlock(name: string, input: unknown): unknown {
  return { type: 'tool_use', id: 'toolu_1', name, input }
}

/** A failed product result of one error subtype. */
export function errorResult(
  subtype: Exclude<SDKResultMessage['subtype'], 'success'>,
  errors: string[] = ['fixture failure'],
  overrides: Partial<SDKResultMessage> = {},
): SDKResultMessage {
  return {
    type: 'result',
    subtype,
    is_error: true,
    errors,
    stop_reason: null,
    uuid: 'r1',
    session_id: 's1',
    usage: usage(),
    ...overrides,
  } as SDKResultMessage
}

/** One partial assistant event, which is what keeps a long query's watchdog armed. */
export function partialMessage(): SDKMessage {
  return {
    type: 'stream_event',
    event: { type: 'ping' },
    parent_tool_use_id: null,
    uuid: 'p1',
    session_id: 's1',
  } as unknown as SDKMessage
}

/** Assemble a request over the default route. */
export function request(overrides: Partial<GenerateOptions> = {}): GenerateOptions {
  return {
    provider: 'claude-code',
    model: 'default',
    system: 'You are the harness.',
    messages: [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'hi' }] })],
    ...overrides,
  }
}

/** A three-message history: user turn, assistant tool call, tool result. */
export function toolConversation(): Message[] {
  const callId = CallId('call-1')
  return [
    createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'list the files' }] }),
    createAssistantMessage({
      source: { provider: 'claude-code', model: 'default' },
      content: [
        { type: 'text', text: 'Running it.' },
        { type: 'tool-call', id: callId, name: 'bash', arguments: '{"command":"ls"}' },
      ],
    }),
    createToolResultMessage({
      callId,
      isError: false,
      content: [{ type: 'text', text: 'a.txt\n' }],
    }),
  ]
}

/** One stored picture: the reference a message carries and the bytes behind it. */
export interface Picture {
  readonly ref: ImageAttachmentRef
  readonly data: Uint8Array
}

/**
 * A picture whose bytes are the given words; nothing here decodes them.
 * @param words - the content, which also decides the reference's id.
 * @returns the reference and the bytes.
 */
export function picture(words: string): Picture {
  const data = Buffer.from(words)
  return {
    data,
    ref: {
      attachmentId: AttachmentId(`sha256:${createHash('sha256').update(data).digest('hex')}`),
      mediaType: 'image/png',
      bytes: data.length,
      width: 4,
      height: 3,
      name: `${words}.png`,
    },
  }
}

/**
 * An attachment store holding some pictures, which fails for any other the way the real one does.
 * @param held - the pictures it holds.
 * @returns the store and the ids it was asked for, in order.
 */
export function pictureStore(...held: readonly Picture[]): { store: PictureStore; reads: string[] } {
  const reads: string[] = []
  return {
    reads,
    store: {
      readImage: (ref) => {
        reads.push(ref.attachmentId)
        const found = held.find(one => one.ref.attachmentId === ref.attachmentId)
        if (found === undefined) return Promise.reject(new AttachmentError('Attachment object is missing.', 'ATTACHMENT_NOT_FOUND'))
        return Promise.resolve({ ref: found.ref, data: found.data })
      },
    },
  }
}

/** Options for {@link fakeChild}. */
export interface FakeChildOptions {
  readonly pid?: number
  readonly waitForExitError?: Error
  readonly closeError?: Error
}

/** A managed child under test control. */
export interface FakeChild {
  readonly handle: SubprocessHandle
  readonly stdin: PassThrough
  readonly stdout: PassThrough
  readonly settle: (outcome?: SubprocessOutcome) => void
  readonly fail: (error: Error) => void
  readonly terminate: Mock<SubprocessHandle['terminate']>
}

/** Build a subprocess handle whose lifecycle a test drives directly. */
export function fakeChild(options: FakeChildOptions = {}): FakeChild {
  const stdin = new PassThrough()
  const stdout = new PassThrough()
  let exited = false
  let resolveDone!: (outcome: SubprocessOutcome) => void
  let rejectDone!: (error: Error) => void
  const done = new Promise<SubprocessOutcome>((resolve, reject) => {
    resolveDone = resolve
    rejectDone = reject
  })
  // Suites deliberately exercise rejected handles.
  void done.catch(() => {})
  const settle = (outcome: SubprocessOutcome = { exitCode: 0, signal: null }): void => {
    if (exited) return
    exited = true
    resolveDone(outcome)
  }
  const fail = (error: Error): void => {
    if (exited) return
    exited = true
    rejectDone(error)
  }
  const terminate = vi.fn<SubprocessHandle['terminate']>(() => { settle() })
  const handle: SubprocessHandle = {
    pid: options.pid ?? 4321,
    stdin,
    stdout,
    stderr: undefined,
    collected: {},
    done,
    terminate,
    waitForExit: vi.fn<SubprocessHandle['waitForExit']>(async () => {
      if (options.waitForExitError !== undefined) throw options.waitForExitError
      await done.catch(() => {})
      return true
    }),
  }
  return { handle, stdin, stdout, settle, fail, terminate }
}
