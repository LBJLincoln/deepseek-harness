/**
 * The context windows the installation reports for the models that answer.
 *
 * Every result names the window of each model its query used. The operator's
 * configuration holds what was known when it was written, so a reported window
 * replaces the configured one from the first answer on.
 *
 * @module @deepseek-ai/dsh-llm-claude-code/window
 */

import type { SDKResultMessage } from '@anthropic-ai/claude-agent-sdk'
import type { ClaudeCodeModel } from './types.ts'

/**
 * Read the window of the model that answered a query.
 * @param result - the query's result message.
 * @param answeredBy - the model that wrote the answer, as the installation names it.
 * @returns the window in tokens, or `undefined` when the result states none for that model.
 */
export function reportedWindow(result: SDKResultMessage, answeredBy: string): number | undefined {
  // An installation older than the pinned SDK may leave the record out.
  const reported = Object.entries((result as Partial<SDKResultMessage>).modelUsage ?? {})
  const window = reported.find(([name, usage]) => name === answeredBy || usage.canonicalModel === answeredBy)?.[1].contextWindow
  return typeof window === 'number' && Number.isSafeInteger(window) && window > 0 ? window : undefined
}

/**
 * What was reported so far, by catalog entry and by the model that answered.
 *
 * A catalog entry has several answering models when one of them declined a
 * session and another one went on with it. The seam asks for the window of an
 * entry without naming a session, so the smallest one counts: a session that
 * could hold more is cut earlier than necessary, and none is let past its limit.
 */
export class ReportedWindows {
  private readonly windows = new Map<string, Map<string, number>>()

  /**
   * Record the window of a model that answered for a catalog entry.
   * @param entry - the entry the request named.
   * @param model - the model that answered, as the installation names it.
   * @param window - its reported window in tokens.
   * @returns true when the number is new and is not the configured one, which is worth one line in the process log.
   */
  learn(entry: ClaudeCodeModel, model: string, window: number): boolean {
    const known = this.windows.get(entry.id) ?? new Map<string, number>()
    if (known.get(model) === window) return false
    this.windows.set(entry.id, known.set(model, window))
    return window !== entry.contextWindow
  }

  /**
   * Resolve the window requests of a catalog entry have.
   * @param entry - the entry, with the operator's own number when there is one.
   * @returns the smallest reported window, else the configured one, else `undefined`.
   */
  of(entry: ClaudeCodeModel): number | undefined {
    const reported = this.windows.get(entry.id)
    return reported === undefined ? entry.contextWindow : Math.min(...reported.values())
  }
}
