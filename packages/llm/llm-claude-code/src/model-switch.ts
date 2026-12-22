/**
 * Which model answers a harness session once the installation changed it.
 *
 * A model can decline a request. The installation then has another model answer
 * and keeps that one for the rest of its own process. Every query of this route
 * is a process of its own, so without a record the next query would ask the
 * first model again, which declines again after reading the whole conversation.
 * The session log is that record: the route appends the change the installation
 * reports and asks the model of the latest one from then on.
 *
 * Only the installation's report of a declined request counts. A model that is
 * overloaded, rate limited, or unavailable is reported by other messages, and
 * the installation asks it again on the next turn.
 *
 * @module @deepseek-ai/dsh-llm-claude-code/model-switch
 */

import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import type { GenerateOptions } from '@deepseek-ai/dsh-llm'
import type { RequestModelSwitch, SessionEvent } from '@deepseek-ai/dsh-session'

/** What the installation reports of one change, before the route it belongs to is known. */
export type ReportedModelSwitch = Pick<RequestModelSwitch, 'from' | 'to' | 'reason'>

/**
 * Read the report that a model declined a request and another one answers the
 * session from here on.
 * @param message - one message of a query's stream.
 * @returns the change, or `undefined` for every other message, among them the
 *   report of an answer given outside the main conversation, which leaves the
 *   session's model as it is.
 */
export function reportedModelSwitch(message: SDKMessage): ReportedModelSwitch | undefined {
  if (message.type !== 'system' || message.subtype !== 'model_refusal_fallback') return undefined
  // `scope` is newer than the pinned SDK's types; an installation that does not
  // send it reports changes of the session's model only.
  if (message.direction !== 'retry' || (message as { scope?: unknown }).scope === 'local') return undefined
  const words = [message.content, message.api_refusal_explanation ?? '']
  return {
    from: message.original_model,
    to: message.fallback_model,
    reason: words.filter(text => text.length > 0).join('\n\n'),
  }
}

/**
 * Find the model a session's requests are answered by after the last change.
 * @param events - the session's log, including the part a resumed session loaded.
 * @param route - the provider route and model id the request names.
 * @returns the model to ask, or `undefined` while no change was recorded and
 *   the catalog entry decides.
 */
export function switchedModel(
  events: readonly SessionEvent[],
  route: Pick<GenerateOptions, 'provider' | 'model'>,
): string | undefined {
  const last = events.findLast((event): event is SessionEvent<'request/model-switch'> =>
    event.type === 'request/model-switch'
    && event.data.provider === route.provider
    && event.data.model === route.model)
  return last?.data.to
}
