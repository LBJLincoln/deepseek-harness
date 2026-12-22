/**
 * Stands in for the `claude` program behind the Agent SDK: it speaks the
 * program's stdio protocol and answers from this file instead of a model.
 * `other-model` answers every request; any other model declines, and
 * `other-model` answers in its place, reported the way the program reports it.
 * The first query of a session calls the shell; a query that resumes one
 * answers with the name of the model it was asked for, so the final answer
 * shows what the route asked.
 *
 * A session whose task names `chart.png` calls `read_image` on it instead, and
 * a query that shows pictures answers with each one's type, size, and digest
 * between the lines around it.
 */

import { createHash } from 'node:crypto'
import { createInterface } from 'node:readline'

const args = process.argv.slice(2)
const asked = args[args.indexOf('--model') + 1]
const resumed = args.some(arg => arg.startsWith('--resume'))
const answeredBy = 'other-model'
const identity = { session_id: '00000000-0000-4000-8000-000000000001', uuid: '00000000-0000-4000-8000-000000000002' }
const usage = { input_tokens: 3, output_tokens: 2, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }

/** One content block of the message a query sends. */
interface Block {
  readonly type: string
  readonly text?: string
  readonly source?: { readonly media_type: string; readonly data: string }
}

/** Every picture of a message, named by what surrounds it and what it holds. */
function pictures(blocks: readonly Block[]): string {
  return blocks.flatMap((block, index) => {
    if (block.source === undefined) return []
    const bytes = Buffer.from(block.source.data, 'base64')
    const before = blocks[index - 1]?.text?.trimEnd().split('\n').at(-1)
    const after = blocks[index + 1]?.text?.split('\n')[0]
    return [`${before} [${block.source.media_type}, ${bytes.length} bytes, sha256 ${createHash('sha256').update(bytes).digest('hex')}] ${after}`]
  }).join('\n')
}

/** The call the first query of a session asks for. */
function call(blocks: readonly Block[]): Record<string, unknown> {
  return blocks.some(block => block.text?.includes('chart.png'))
    ? { type: 'tool_use', id: 'toolu_1', name: 'mcp__dsh__read_image', input: { file_path: 'chart.png' } }
    : { type: 'tool_use', id: 'toolu_1', name: 'mcp__dsh__bash', input: { command: 'echo MODEL_SWITCH', description: 'Print a marker' } }
}

function publish(message: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify({ ...identity, ...message })}\n`)
}

function answer(blocks: readonly Block[]): void {
  if (asked !== answeredBy) {
    publish({
      type: 'system',
      subtype: 'model_refusal_fallback',
      trigger: 'refusal',
      direction: 'retry',
      scope: 'session',
      original_model: asked,
      fallback_model: answeredBy,
      request_id: null,
      api_refusal_category: 'cyber',
      api_refusal_explanation: null,
      content: `${asked}'s safeguards flagged this message. Switched to ${answeredBy}.\n\nDetails: \`[cyber]\``,
    })
  }
  const content = resumed
    ? [{ type: 'text', text: pictures(blocks) || `Answered by ${answeredBy}, asked for ${asked}.` }]
    : [call(blocks)]
  publish({
    type: 'assistant',
    message: { id: 'msg_1', type: 'message', role: 'assistant', model: answeredBy, content, usage },
    parent_tool_use_id: null,
  })
  publish(resumed
    ? { type: 'result', subtype: 'success', is_error: false, stop_reason: 'end_turn', result: 'answered', usage }
    : { type: 'result', subtype: 'error_max_turns', is_error: true, stop_reason: 'tool_use', errors: ['Reached maximum number of turns (1)'], usage })
}

for await (const line of createInterface({ input: process.stdin })) {
  const message = JSON.parse(line) as {
    readonly type: string
    readonly request_id?: string
    readonly message?: { readonly content: readonly Block[] }
  }
  if (message.type === 'control_request') {
    publish({
      type: 'control_response',
      response: { subtype: 'success', request_id: message.request_id, response: { commands: [], models: [], account: {} } },
    })
  }
  if (message.type === 'user') answer(message.message?.content ?? [])
}
