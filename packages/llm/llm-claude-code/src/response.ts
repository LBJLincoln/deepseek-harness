/**
 * Map one product query back onto the seam: read the answer out of the query's
 * assistant messages, translate token accounting, and classify a result that
 * carries no answer into the seam's provider-neutral error codes.
 *
 * @module @deepseek-ai/dsh-llm-claude-code/response
 */

import type {
  NonNullableUsage,
  SDKAssistantMessage,
  SDKMessage,
  SDKRateLimitInfo,
  SDKResultMessage,
} from '@anthropic-ai/claude-agent-sdk'
import {
  CallId,
  CONTEXT_WINDOW_EXCEEDED_CODE,
  EMPTY_RESPONSE_CODE,
  isContextWindowExceededError,
  isQuotaExceededError,
  LlmError,
  QUOTA_EXCEEDED_CODE,
  quotaRetryAfter,
} from '@deepseek-ai/dsh-llm'
import type { LlmErrorOptions, StreamChunk, TokenUsage } from '@deepseek-ai/dsh-llm'
import { harnessToolName } from './tools.ts'
import type { ClaudeCodeAnswer, ClaudeCodeReplayState, ClaudeCodeToolCall } from './types.ts'

/** Code for a reply the seam cannot read as one model response. */
export const MALFORMED_RESPONSE_CODE = 'MALFORMED_RESPONSE'

/** Code for a query the product ended without producing its answer. */
export const PRODUCT_ERROR_CODE = 'PRODUCT_ERROR'

/** Code for a query the product stopped at its turn bound with nothing to deliver. */
export const MAX_TURNS_CODE = 'MAX_TURNS'

/**
 * Code for a transient failure of the query itself rather than of the model's
 * answer: a product-side API failure reported on an otherwise successful
 * result, and any SDK failure raised without a result at all.
 */
export const TRANSPORT_CODE = 'TRANSPORT'

/**
 * Code for a query the API refused for its request rate: a successful result
 * the product marked failed with HTTP status 429 and no usage-limit notice,
 * which the retry policy repeats after its own delay.
 */
export const RATE_LIMIT_CODE = 'RATE_LIMIT'

/**
 * Code for a request the model declined with no other model left to answer it.
 * The default retry policy does not repeat it: the same request is declined
 * again, after the model has read the whole conversation once more.
 */
export const REFUSAL_CODE = 'REFUSAL'

/** Stop reason of a response the model declined to give. */
const REFUSAL_STOP_REASON = 'refusal'

/**
 * Terminal reasons of a query whose conversation was refused for its size: by
 * the product before it asked the model API, by the API for too many tokens, or
 * for pictures that are too many or too heavy together and that the product
 * found no way to send.
 */
const SIZE_REASONS: ReadonlySet<SDKResultMessage['terminal_reason']> = new Set(['blocking_limit', 'prompt_too_long', 'image_error'])

/** HTTP status the API answers a request it refused for its size in bytes with. */
const REQUEST_TOO_LARGE = 413

/** HTTP status the API answers a request it refused for its rate with. */
const TOO_MANY_REQUESTS = 429

/**
 * The words for a conversation beyond the model's window: the product refuses
 * one itself before it asks the API, and the API opens its own refusal with
 * the same ones. Neither names the context, which the seam's classifier asks for.
 */
const PROMPT_TOO_LONG = /\bprompt is too long\b/i

function malformed(detail: string): LlmError {
  return new LlmError(`llm-claude-code: ${detail}`, MALFORMED_RESPONSE_CODE)
}

/**
 * Read one call's arguments. The API delivers the model's arguments already
 * parsed, so re-serializing them is the only representation this route can
 * carry; anything but a JSON object means the value did not survive the CLI's
 * process boundary intact.
 */
function callArguments(raw: unknown, name: string): string {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw malformed(`the call to "${name}" carried no JSON object of arguments`)
  }
  return JSON.stringify(raw)
}

/** Translate one `tool_use` block into the call the agent loop executes. */
function toolCall(called: string, input: unknown, offered: ReadonlySet<string>): ClaudeCodeToolCall {
  const name = harnessToolName(called)
  if (!offered.has(name)) {
    throw malformed(`the reply called "${called}", which this request did not offer`)
  }
  return { name, arguments: callArguments(input, name) }
}

/** The held messages but for the ones a list of message uuids names. */
function withoutUuids(
  held: readonly SDKAssistantMessage[],
  uuids: readonly string[] = [],
): readonly SDKAssistantMessage[] {
  return held.filter(one => !uuids.includes(one.uuid))
}

/**
 * Fold one message of a query into the assistant messages its answer consists
 * of.
 *
 * A model can write text and complete tool calls before it declines, and the
 * product publishes them as they arrive. It then asks again and names what no
 * longer counts: the messages it retracted when another model took over, or
 * the API response its note about the declined one refers to. Those leave the
 * answer here; otherwise the harness would show that text and run those calls
 * beside the ones of the response that stands.
 * @param held - the assistant messages that stand so far.
 * @param message - the query's next message.
 * @returns the assistant messages that stand after it.
 */
export function standingMessages(
  held: readonly SDKAssistantMessage[],
  message: SDKMessage,
): readonly SDKAssistantMessage[] {
  switch (message.type) {
    case 'assistant':
      return [...withoutUuids(held, message.supersedes), message]
    case 'system':
      return message.subtype === 'model_refusal_fallback'
        ? withoutUuids(held, message.retracted_message_uuids)
        : held
    case 'user': {
      // Newer than the pinned SDK's types, and absent on every other user message.
      const declined = (message as { refused_message_id?: unknown }).refused_message_id
      return declined === undefined ? held : held.filter(one => one.message.id !== declined)
    }
    default:
      return held
  }
}

/**
 * Read the answer out of the query's assistant messages, in the order the
 * product published them. One API message may arrive as several assistant
 * messages, one per block, so text joins across messages and calls keep their
 * order across them.
 * @param messages - the query's assistant messages that stand.
 * @param offered - the harness tool names this request offered.
 * @returns the visible text and the tool calls to hand back to the agent loop.
 */
export function parseAnswer(
  messages: readonly SDKAssistantMessage[],
  offered: ReadonlySet<string>,
): ClaudeCodeAnswer {
  const texts: string[] = []
  const toolCalls: ClaudeCodeToolCall[] = []
  for (const message of messages) {
    for (const block of message.message.content) {
      switch (block.type) {
        case 'text':
          texts.push(block.text)
          break
        case 'tool_use':
          toolCalls.push(toolCall(block.name, block.input, offered))
          break
        default:
          // Thinking and every other block the product may publish carry
          // nothing this seam delivers: an answer is text and tool calls.
          break
      }
    }
  }
  return { content: texts.join(''), toolCalls }
}

/**
 * Decide whether a result delivers the reply the assistant messages carry.
 *
 * A reply that calls tools ends the query at the turn bound, because the
 * product runs the call it just asked for and has no turn left to speak again.
 * That terminal is this route's normal end for a tool-calling reply; a bound
 * reached with no call is the failure {@link resultFailure} codes as
 * `MAX_TURNS`. A query that ends on a declined response delivers nothing,
 * whatever the model wrote before it declined.
 * @param result - the product's result message.
 * @param messages - the query's assistant messages that stand.
 * @returns true when the answer is the query's outcome rather than a failure.
 */
export function deliversAnswer(
  result: SDKResultMessage,
  messages: readonly SDKAssistantMessage[],
): boolean {
  if (result.stop_reason === REFUSAL_STOP_REASON) return false
  if (result.subtype === 'success') return !result.is_error
  return result.subtype === 'error_max_turns'
    && messages.some(message => message.message.content.some(block => block.type === 'tool_use'))
}

/** Read one usage counter across the CLI's JSON boundary, where a field may be absent. */
function tokenCount(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

/**
 * Translate the product's token accounting into the seam's disjoint counts.
 * The product already reports uncached input separately from cache reads and
 * writes, so no subtraction is needed.
 * @param usage - the result's usage record.
 * @returns disjoint harness counts; cache fields only when the product reported them.
 */
export function mapUsage(usage: NonNullableUsage): TokenUsage {
  const cacheReadTokens = tokenCount(usage.cache_read_input_tokens)
  const cacheWriteTokens = tokenCount(usage.cache_creation_input_tokens)
  return {
    inputTokens: tokenCount(usage.input_tokens),
    outputTokens: tokenCount(usage.output_tokens),
    ...cacheReadTokens > 0 ? { cacheReadTokens } : {},
    ...cacheWriteTokens > 0 ? { cacheWriteTokens } : {},
  }
}

/**
 * The HTTP status of the API failure a successful query the product marked
 * failed reports, as the seam's own `status` fact. Absent when the product
 * reported none, or one outside the HTTP range the seam validates.
 */
function apiStatus(message: SDKResultMessage): Pick<LlmErrorOptions, 'status'> {
  if (message.subtype !== 'success') return {}
  const status = message.api_error_status
  return typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599
    ? { status }
    : {}
}

/** Whether the conversation was refused for its size, so that only a shorter one can be answered. */
function isConversationTooLarge(message: SDKResultMessage, detail: string): boolean {
  return SIZE_REASONS.has(message.terminal_reason)
    || apiStatus(message).status === REQUEST_TOO_LARGE
    || PROMPT_TOO_LONG.test(detail)
    || isContextWindowExceededError(detail)
}

/**
 * Whether a query was refused by the installation's usage limit: the CLI
 * published a rate-limit event in the `rejected` state, or the result's text
 * is the product's usage-limit notice. The event is the structured signal and
 * outranks the text; the text is what the recorded logs prove the product
 * states when the event is absent.
 * @param rateLimit - the last rate-limit event of the query, when it published one.
 * @param detail - every string the result reported, joined.
 * @returns true for a refusal no repeat of the request can lift.
 */
export function isUsageLimitRefusal(rateLimit: SDKRateLimitInfo | undefined, detail: string): boolean {
  return rateLimit?.status === 'rejected' || isQuotaExceededError(detail)
}

/**
 * The seam's `QUOTA` failure for a query the installation's usage limit
 * refused, carrying the API status the result reported and the delay until
 * the reset: the rejected rate-limit event's `resetsAt` (unix seconds) when
 * the installation published one, else the clock time of the notice text.
 * @param text - the failure's message.
 * @param detail - every string the result reported, joined.
 * @param rateLimit - the last rate-limit event of the query, when it published one.
 * @param now - epoch milliseconds the result was read at.
 * @param status - the API status option the result carried.
 * @returns the failure to throw.
 */
function usageLimitFailure(
  text: string,
  detail: string,
  rateLimit: SDKRateLimitInfo | undefined,
  now: number,
  status: Pick<LlmErrorOptions, 'status'> = {},
): LlmError {
  return new LlmError(text, QUOTA_EXCEEDED_CODE, { ...status, ...quotaRetryAfter(detail, now, rateLimit?.resetsAt) })
}

/**
 * Classify one query that carries no answer. Every code, terminal reason, and
 * message the product reported joins one detail string so the seam's shared
 * classifiers see the same evidence they see from an HTTP provider. A
 * successful query the product itself marked failed carries an API failure of
 * its own in `result` — a connection, rate, or capacity failure of the request
 * it made — so that text joins the detail: the installation's usage limit is
 * `QUOTA`, carrying the delay until the stated reset; a 429 with no such
 * notice is `RATE_LIMIT`; the residue is transient. A conversation refused for
 * its size, in tokens, bytes, or pictures, is `CONTEXT_WINDOW_EXCEEDED`, which
 * the harness answers by condensing the conversation. A query that ended on a
 * declined response is `REFUSAL` ahead of all of these, because its stop
 * reason states it and the text is the product's explanation to the user.
 * @param message - the product's result message.
 * @param rateLimit - the last rate-limit event the query published, when it published one.
 * @param now - epoch milliseconds the result was read at; the reset delay is measured from it.
 * @returns the seam-coded failure to throw for this query.
 */
export function resultFailure(
  message: SDKResultMessage,
  rateLimit?: SDKRateLimitInfo,
  now: number = Date.now(),
): LlmError {
  const reported = message.subtype === 'success' ? [message.result] : message.errors
  const detail = [message.subtype, message.terminal_reason, message.stop_reason, ...reported]
    .filter(part => typeof part === 'string' && part.length > 0)
    .join(' ')
  const text = `llm-claude-code: the query failed: ${detail}`
  if (message.stop_reason === REFUSAL_STOP_REASON) return new LlmError(text, REFUSAL_CODE)
  if (isConversationTooLarge(message, detail)) return new LlmError(text, CONTEXT_WINDOW_EXCEEDED_CODE)
  if (isUsageLimitRefusal(rateLimit, detail)) return usageLimitFailure(text, detail, rateLimit, now, apiStatus(message))
  switch (message.subtype) {
    case 'success': {
      const status = apiStatus(message)
      return new LlmError(text, status.status === TOO_MANY_REQUESTS ? RATE_LIMIT_CODE : TRANSPORT_CODE, status)
    }
    case 'error_max_turns':
      return new LlmError(text, MAX_TURNS_CODE)
    case 'error_max_budget_usd':
      return new LlmError(text, QUOTA_EXCEEDED_CODE)
    case 'error_max_structured_output_retries':
      return new LlmError(text, MALFORMED_RESPONSE_CODE)
    case 'error_during_execution':
      return new LlmError(text, PRODUCT_ERROR_CODE)
  }
}

/**
 * Emit one answer as the seam's chunk protocol: the visible text block first,
 * then one block per tool call, then usage and the terminal finish.
 * @param answer - the answer read from the query's assistant messages.
 * @param usage - the product's token accounting for this query.
 * @param responseId - the result's own identity, which makes call ids unique per response.
 * @param replayState - how this step reached the installation, carried on the finish chunk.
 * @returns the chunks in protocol order.
 */
export function answerChunks(
  answer: ClaudeCodeAnswer,
  usage: NonNullableUsage,
  responseId: string,
  replayState: ClaudeCodeReplayState,
): StreamChunk[] {
  if (answer.content.length === 0 && answer.toolCalls.length === 0) {
    throw new LlmError(
      'llm-claude-code: the query completed with no text and no tool calls',
      EMPTY_RESPONSE_CODE,
    )
  }
  const chunks: StreamChunk[] = []
  let index = 0
  if (answer.content.length > 0) {
    chunks.push(
      { type: 'block-start', index, blockType: 'text' },
      { type: 'text-delta', index, text: answer.content },
      { type: 'block-end', index, block: { type: 'text', text: answer.content } },
    )
    index += 1
  }
  for (const [position, call] of answer.toolCalls.entries()) {
    const id = CallId(`${responseId}-${position}`)
    chunks.push(
      { type: 'block-start', index, blockType: 'tool-call' },
      { type: 'tool-call-delta', index, id, name: call.name, argumentsDelta: call.arguments },
      {
        type: 'block-end',
        index,
        block: { type: 'tool-call', id, name: call.name, arguments: call.arguments },
      },
    )
    index += 1
  }
  chunks.push({ type: 'usage', usage: mapUsage(usage) })
  chunks.push({
    type: 'finish',
    reason: answer.toolCalls.length > 0 ? { kind: 'tool-calls' } : { kind: 'stop' },
    replayState,
  })
  return chunks
}
