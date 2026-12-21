/**
 * The distinct acceptance commands of a shift's tickets: shared commands once
 * with every carrier, first-occurrence order, the heavy lock's wrapping, and
 * whole-line equality.
 */

import { describe, expect, it } from 'vitest'
import { HARNESS_QUEUE_POLICY } from '../../../../../scripts/enterprise-tickets.ts'
import { distinctRuns } from './distinct-runs.ts'
import { acceptanceRun } from './shift.ts'
import type { Ticket } from './shift.ts'

const LOCK = '/tmp/test-heavy.lock'

function ticket(id: string, acceptance: readonly { id: string; run: string }[]): Ticket {
  return {
    id,
    title: `Ticket ${id}`,
    division: 'harness-core',
    seat: 'seed-tools-steward',
    kind: 'chore',
    source: { path: 'tools/README.md', anchor: 'tools' },
    task: 'tools/README.md:1 states the task.',
    scope: ['tools/'],
    acceptance,
    budget: { maxTotalTokens: 1000, maxWallMs: 1000 },
    priority: 1,
  }
}

function own(id: string, grep: string): Ticket {
  return ticket(id, [
    { id: 'typecheck', run: 'pnpm run typecheck' },
    { id: 'grep', run: grep },
    { id: 'doc-sync', run: 'pnpm run doc-sync' },
  ])
}

describe('distinctRuns', () => {
  const first = own('T-0001', 'grep -q one tools/a.md')
  const second = own('T-0002', 'grep -q two tools/b.md')

  it('yields each shared command once, naming both tickets, in first-occurrence order', () => {
    expect(distinctRuns([first, second], HARNESS_QUEUE_POLICY, undefined)).toEqual([
      {
        run: 'pnpm run typecheck',
        carriers: [{ ticketId: 'T-0001', checkId: 'typecheck' }, { ticketId: 'T-0002', checkId: 'typecheck' }],
      },
      { run: 'grep -q one tools/a.md', carriers: [{ ticketId: 'T-0001', checkId: 'grep' }] },
      {
        run: 'pnpm run doc-sync',
        carriers: [{ ticketId: 'T-0001', checkId: 'doc-sync' }, { ticketId: 'T-0002', checkId: 'doc-sync' }],
      },
      { run: 'grep -q two tools/b.md', carriers: [{ ticketId: 'T-0002', checkId: 'grep' }] },
    ])
  })

  it('writes the shared heavy commands as the flock lines acceptanceRun writes under a heavy lock', () => {
    const runs = distinctRuns([first, second], HARNESS_QUEUE_POLICY, LOCK).map(entry => entry.run)
    expect(runs).toEqual([
      acceptanceRun('pnpm run typecheck', HARNESS_QUEUE_POLICY, LOCK),
      'grep -q one tools/a.md',
      acceptanceRun('pnpm run doc-sync', HARNESS_QUEUE_POLICY, LOCK),
      'grep -q two tools/b.md',
    ])
    expect(runs[0]).toBe(`flock '${LOCK}' bash -c 'pnpm run typecheck'`)
    expect(runs[2]).toBe(`flock '${LOCK}' bash -c 'pnpm run doc-sync'`)
  })

  it('keeps two commands that differ in one character separate', () => {
    const a = ticket('T-0001', [{ id: 'grep', run: 'grep -q one tools/a.md' }])
    const b = ticket('T-0002', [{ id: 'grep', run: 'grep -q onE tools/a.md' }])
    expect(distinctRuns([a, b], HARNESS_QUEUE_POLICY, undefined).map(entry => entry.run)).toEqual([
      'grep -q one tools/a.md',
      'grep -q onE tools/a.md',
    ])
  })

  it('yields one ticket alone unchanged and in order', () => {
    expect(distinctRuns([first], HARNESS_QUEUE_POLICY, undefined)).toEqual([
      { run: 'pnpm run typecheck', carriers: [{ ticketId: 'T-0001', checkId: 'typecheck' }] },
      { run: 'grep -q one tools/a.md', carriers: [{ ticketId: 'T-0001', checkId: 'grep' }] },
      { run: 'pnpm run doc-sync', carriers: [{ ticketId: 'T-0001', checkId: 'doc-sync' }] },
    ])
  })

  it('names both check ids of a command one ticket carries under two ids', () => {
    const twice = ticket('T-0001', [
      { id: 'first', run: 'grep -q one tools/a.md' },
      { id: 'second', run: 'grep -q one tools/a.md' },
    ])
    expect(distinctRuns([twice], HARNESS_QUEUE_POLICY, undefined)).toEqual([
      {
        run: 'grep -q one tools/a.md',
        carriers: [{ ticketId: 'T-0001', checkId: 'first' }, { ticketId: 'T-0001', checkId: 'second' }],
      },
    ])
  })
})
