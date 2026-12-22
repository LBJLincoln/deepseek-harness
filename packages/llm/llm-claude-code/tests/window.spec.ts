/** The context window a result reports, and the one a catalog entry has after several reports. */

import { describe, expect, it } from 'vitest'
import type { SDKResultMessage } from '@anthropic-ai/claude-agent-sdk'
import { ReportedWindows, reportedWindow } from '../src/window.ts'
import { successResult } from './fixture.ts'

/** A result that reports a window per model. */
function reporting(modelUsage: Record<string, unknown>): SDKResultMessage {
  return successResult({ modelUsage } as unknown as Partial<SDKResultMessage>)
}

describe('reportedWindow', () => {
  it('reads the window of the model that answered, by its name or by its canonical name', () => {
    const result = reporting({
      declined: { contextWindow: 500_000 },
      'answering[variant]': { contextWindow: 1_000_000, canonicalModel: 'answering' },
    })
    expect(reportedWindow(result, 'declined')).toBe(500_000)
    expect(reportedWindow(result, 'answering')).toBe(1_000_000)
  })

  it.each([
    ['names another model', reporting({ other: { contextWindow: 1 } })],
    ['states no usable number', reporting({ answering: { contextWindow: 0 } })],
    ['states a fraction', reporting({ answering: { contextWindow: 1.5 } })],
    ['states no window', reporting({ answering: {} })],
    ['carries no record', successResult()],
  ])('has none when the result %s', (_label, result) => {
    expect(reportedWindow(result, 'answering')).toBeUndefined()
  })
})

describe('ReportedWindows', () => {
  const entry = { id: 'default', contextWindow: 200_000 }

  it('answers with the configured window until one is reported, and keeps entries apart', () => {
    const windows = new ReportedWindows()
    expect(windows.of(entry)).toBe(200_000)
    expect(windows.of({ id: 'unknown' })).toBeUndefined()
    windows.learn(entry, 'answering', 1_000_000)
    expect(windows.of(entry)).toBe(1_000_000)
    expect(windows.of({ id: 'other', contextWindow: 7 })).toBe(7)
  })

  it('calls for a line in the log once per number that is not the configured one', () => {
    const windows = new ReportedWindows()
    expect(windows.learn(entry, 'answering', 200_000)).toBe(false)
    expect(windows.learn(entry, 'answering', 1_000_000)).toBe(true)
    expect(windows.learn(entry, 'answering', 1_000_000)).toBe(false)
    expect(windows.learn(entry, 'second', 400_000)).toBe(true)
    expect(windows.of(entry)).toBe(400_000)
  })
})
