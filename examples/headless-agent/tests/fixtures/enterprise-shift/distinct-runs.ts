/**
 * The distinct acceptance command lines of one shift's tickets, so the
 * program's integration runs each command once over the merged head however
 * many tickets carry it.
 */

import type { QueuePolicy } from '../../../../../scripts/enterprise-tickets.ts'
import { acceptanceRun } from './shift.ts'
import type { Ticket } from './shift.ts'

/** One acceptance check that carries a command: the ticket and the check id it has there. */
export interface RunCarrier {
  readonly ticketId: string
  readonly checkId: string
}

/** One distinct command line and every acceptance check that carries it. */
export interface DistinctRun {
  /** The command line exactly as {@link acceptanceRun} writes it. */
  readonly run: string
  /** Every carrier in ticket order, then the order of the ticket's acceptance. */
  readonly carriers: readonly [RunCarrier, ...RunCarrier[]]
}

/**
 * The distinct command lines of the tickets' acceptance, each as
 * {@link acceptanceRun} writes it under the policy and the heavy lock, in the
 * order each first occurs over the tickets in order and each ticket's
 * acceptance in order. Two commands are the same only when their whole command
 * lines are equal as strings: nothing is normalised and no command is taken to
 * cover another. A command one ticket carries under two check ids appears once
 * and names both.
 * @param tickets - the shift's tickets, in order.
 * @param policy - the queue's policy, which marks heavy runs.
 * @param heavyLock - the lock file the heavy commands take, or `undefined` to run them unlocked.
 * @returns the distinct commands, each with every ticket id and check id that carries it.
 */
export function distinctRuns(
  tickets: readonly Ticket[],
  policy: QueuePolicy,
  heavyLock: string | undefined,
): DistinctRun[] {
  const byRun = new Map<string, { run: string; carriers: [RunCarrier, ...RunCarrier[]] }>()
  for (const ticket of tickets) {
    for (const check of ticket.acceptance) {
      const run = acceptanceRun(check.run, policy, heavyLock)
      const carrier = { ticketId: ticket.id, checkId: check.id }
      const found = byRun.get(run)
      if (found === undefined) byRun.set(run, { run, carriers: [carrier] })
      else found.carriers.push(carrier)
    }
  }
  return [...byRun.values()]
}
