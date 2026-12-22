/**
 * A local stand-in for the model API behind the installed program: it answers
 * every request with a script instead of a model, declines or overloads the
 * models it is told to, refuses pictures or whole requests when told to, and
 * keeps the body of each request it was sent.
 */

import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

/** How the API refuses a request for its size. */
const SIZE_REFUSALS = {
  tokens: { status: 400, error: { type: 'invalid_request_error', message: 'prompt is too long: 200508 tokens > 200000 maximum' } },
  bytes: { status: 413, error: { type: 'request_too_large', message: 'Request exceeds the maximum size' } },
  pictures: { status: 400, error: { type: 'invalid_request_error', message: 'messages.0.content: Too much media: 0 document pages + 101 images > 100' } },
} as const

/** What the stand-in does with the requests of one test. */
export interface StandInScript {
  /** Models whose answers end with the stop reason of a declined request. */
  readonly declines?: readonly string[]
  /** Tool a model calls, after a line of text, before it declines; without one it declines with no output at all. */
  readonly callsBeforeDeclining?: string
  /** Models that answer HTTP 529, as an overloaded API does. */
  readonly overloaded?: readonly string[]
  /** Answer HTTP 400 to a request that holds a picture, as the API does for one beyond its limits. */
  readonly refusesPictures?: boolean
  /** Prompt tokens every answer reports to have read from the cache, by which the program judges how full a conversation is. */
  readonly promptTokens?: number
  /** Refuse every request for its size in tokens, in bytes, or in pictures. */
  readonly tooLarge?: keyof typeof SIZE_REFUSALS
}

/** One content block of a request, as far as the tests read it. */
export interface StandInBlock {
  readonly type: string
  readonly text?: string
  readonly source?: { readonly type: string; readonly media_type: string; readonly data: string }
}

/** One request the stand-in was sent. */
interface StandInRequest {
  /** Model the program asked. */
  readonly model: string
  /** The complete request body, as text. */
  readonly body: string
  /** The blocks of the request's user messages, in order; a message that is one string is one text block. */
  readonly shown: readonly StandInBlock[]
}

/** A running stand-in. */
export interface StandInModel {
  /** Base URL to give the program as `ANTHROPIC_BASE_URL`. */
  readonly url: string
  /** Every model request so far, in arrival order. */
  readonly requests: readonly StandInRequest[]
  /** Stop listening and drop open connections. */
  close(): Promise<void>
}

/** One message of a request body. */
interface StandInMessage {
  readonly role: string
  readonly content: string | readonly StandInBlock[]
}

/** What a request shows the model: the blocks of its user messages. */
function shownBlocks(messages: readonly StandInMessage[]): StandInBlock[] {
  return messages.filter(message => message.role === 'user').flatMap(message =>
    typeof message.content === 'string' ? [{ type: 'text', text: message.content }] : [...message.content])
}

/** One server-sent event, whose `type` is also its event name. */
interface StandInEvent {
  readonly type: string
  readonly [field: string]: unknown
}

/** The events of one text block. */
function textEvents(index: number, text: string): readonly StandInEvent[] {
  return [
    { type: 'content_block_start', index, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index, delta: { type: 'text_delta', text } },
    { type: 'content_block_stop', index },
  ]
}

/** The events of one complete tool call without arguments. */
function callEvents(index: number, id: string, name: string): readonly StandInEvent[] {
  return [
    { type: 'content_block_start', index, content_block: { type: 'tool_use', id, name, input: {} } },
    { type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: '{}' } },
    { type: 'content_block_stop', index },
  ]
}

/** The event stream of one answer: a line of text, or a declined response with the output the script gives it. */
function answerEvents(script: StandInScript, model: string, number: number): readonly StandInEvent[] {
  const usage = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: script.promptTokens ?? 0, cache_creation_input_tokens: 0 }
  const declined = script.declines?.includes(model) === true
  const output = !declined
    ? textEvents(0, `answer ${number}`)
    : script.callsBeforeDeclining === undefined
      ? []
      : [...textEvents(0, `declined ${number}`), ...callEvents(1, `toolu_${number}`, script.callsBeforeDeclining)]
  return [
    {
      type: 'message_start',
      message: { id: `msg_${number}`, type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage },
    },
    ...output,
    {
      type: 'message_delta',
      delta: declined
        ? { stop_reason: 'refusal', stop_sequence: null, stop_details: { type: 'refusal', category: 'cyber', explanation: 'The stand-in declined.' } }
        : { stop_reason: 'end_turn', stop_sequence: null },
      usage: { output_tokens: 1 },
    },
    { type: 'message_stop' },
  ]
}

/**
 * Start a stand-in on a free local port.
 * @param script - which models decline, after which output, which are overloaded, whether pictures or requests are
 *   refused, and how long the conversation is said to be.
 * @returns the running stand-in.
 */
export async function startStandInModel(script: StandInScript = {}): Promise<StandInModel> {
  const requests: StandInRequest[] = []
  const server = createServer((request, response) => {
    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk: string) => { body += chunk })
    request.on('end', () => {
      const json = { 'content-type': 'application/json' }
      if (!request.url?.startsWith('/v1/messages') || request.url.includes('count_tokens')) {
        response.writeHead(200, json).end('{"input_tokens":1}')
        return
      }
      const { model, messages } = JSON.parse(body) as { model: string; messages: readonly StandInMessage[] }
      const shown = shownBlocks(messages)
      requests.push({ model, body, shown })
      if (script.overloaded?.includes(model) === true) {
        response.writeHead(529, json).end('{"type":"error","error":{"type":"overloaded_error","message":"stand-in"}}')
        return
      }
      if (script.tooLarge !== undefined) {
        const { status, error } = SIZE_REFUSALS[script.tooLarge]
        response.writeHead(status, json).end(JSON.stringify({ type: 'error', error }))
        return
      }
      if (script.refusesPictures === true && shown.some(block => block.type === 'image')) {
        response.writeHead(400, json).end(JSON.stringify({
          type: 'error',
          error: {
            type: 'invalid_request_error',
            message: 'messages.0.content.1.image.source.base64.data: At least one of the image dimensions exceed max allowed size: 8000 pixels',
          },
        }))
        return
      }
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      for (const event of answerEvents(script, model, requests.length)) {
        response.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
      }
      response.end()
    })
  })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    close: () => new Promise<void>((resolve) => {
      server.closeAllConnections()
      server.close(() => { resolve() })
    }),
  }
}
