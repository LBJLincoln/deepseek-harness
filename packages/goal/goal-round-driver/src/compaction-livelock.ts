/**
 * Compaction-livelock detection over a session log.
 * @module @deepseek-ai/dsh-goal-round-driver/compaction-livelock
 */

import type { SessionEvent } from '@deepseek-ai/dsh-session'

/**
 * Consecutive compactions without progress at which the driver blocks the goal.
 * Fixed: the driver exposes no configuration.
 */
export const MAX_IDLE_COMPACTIONS = 5

/**
 * Count the `compaction/end` events at the tail of a session log that follow
 * the newest `assistant/message` or `tool/result`. Other event types are
 * ignored; a log with no progress event counts every `compaction/end`.
 * @param events - The session log, oldest event first.
 * @returns The number of compactions completed since the last progress event.
 */
export function consecutiveIdleCompactions(events: readonly SessionEvent[]): number {
  let count = 0
  for (const event of events.toReversed()) {
    // Widened to string: the compaction event types are declared by the
    // compaction package, which this package does not depend on.
    const type: string = event.type
    if (type === 'assistant/message' || type === 'tool/result') break
    if (type === 'compaction/end') count++
  }
  return count
}
