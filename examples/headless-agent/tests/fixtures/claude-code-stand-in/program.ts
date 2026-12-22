/**
 * Stands in for the `claude` program behind the Agent SDK: it speaks the
 * program's stdio protocol and answers from this file instead of a model.
 * `other-model` answers every request; any other model declines, and
 * `other-model` answers in its place, reported the way the program reports it.
 * The first query of a session calls the shell; a query that resumes one
 * answers with the name of the model it was asked for, so the final answer
 * shows what the route asked.
 */

import { createInterface } from 'node:readline'

const args = process.argv.slice(2)
const asked = args[args.indexOf('--model') + 1]
const resumed = args.some(arg => arg.startsWith('--resume'))
const answeredBy = 'other-model'
const identity = { session_id: '00000000-0000-4000-8000-000000000001', uuid: '00000000-0000-4000-8000-000000000002' }
const usage = { input_tokens: 3, output_tokens: 2, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }

function publish(message: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify({ ...identity, ...message })}\n`)
}

function answer(): void {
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
    ? [{ type: 'text', text: `Answered by ${answeredBy}, asked for ${asked}.` }]
    : [{ type: 'tool_use', id: 'toolu_1', name: 'mcp__dsh__bash', input: { command: 'echo MODEL_SWITCH', description: 'Print a marker' } }]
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
  const message = JSON.parse(line) as { readonly type: string; readonly request_id?: string }
  if (message.type === 'control_request') {
    publish({
      type: 'control_response',
      response: { subtype: 'success', request_id: message.request_id, response: { commands: [], models: [], account: {} } },
    })
  }
  if (message.type === 'user') answer()
}
