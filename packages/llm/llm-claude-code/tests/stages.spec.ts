/**
 * Where a long message is cut so that the service still finds the stored
 * conversation: how many blocks an answer puts in between, and which leading
 * parts of the message are stored first.
 */

import { describe, expect, it } from 'vitest'
import { answerBlocks, LOOKBACK_BLOCKS, prefixStages } from '../src/stages.ts'
import { assistantMessage, textBlock, toolUseBlock } from './fixture.ts'

const CALL = toolUseBlock('mcp__dsh__bash', {})
const THOUGHT = { type: 'thinking', thinking: '', signature: '' }

/** The blocks of a message with so many pictures, each behind a line of text, and a last line. */
function shown(pictures: number): { type: string }[] {
  return [...Array.from({ length: pictures }, () => [{ type: 'text' }, { type: 'image' }]).flat(), { type: 'text' }]
}

describe('answerBlocks', () => {
  it('counts every block, a run of calls as one, and all results of the calls as one more', () => {
    expect(answerBlocks([assistantMessage(textBlock('done'))])).toBe(1)
    expect(answerBlocks([assistantMessage(THOUGHT), assistantMessage(CALL), assistantMessage(CALL)])).toBe(3)
    expect(answerBlocks([assistantMessage(THOUGHT, textBlock('two parts'), CALL, THOUGHT, CALL)])).toBe(6)
    expect(answerBlocks([])).toBe(0)
  })
})

describe('prefixStages', () => {
  it('leaves a message alone that lies within reach together with what stands around it', () => {
    expect(prefixStages([{ type: 'text' }], 3, 0)).toEqual([])
    expect(prefixStages(shown(5), 3, 5)).toEqual([])
    expect(3 + shown(5).length + 5).toBeLessThanOrEqual(LOOKBACK_BLOCKS)
  })

  it('cuts behind pictures, every part within reach of the one before', () => {
    expect(prefixStages(shown(6), 3, 6)).toEqual([12])
    expect(prefixStages(shown(8), 3, 8)).toEqual([16])
    expect(prefixStages(shown(20), 3, 20)).toEqual([16, 36, 40])
    expect(prefixStages(shown(9), 2, 0)).toEqual([18])
  })

  it('stores what it can when the lines behind the pictures alone are longer than the reach', () => {
    expect(prefixStages(shown(30), 3, 30)).toEqual([16, 36, 56, 60])
  })

  it('has nothing to store when no picture lies within reach', () => {
    expect(prefixStages(shown(8), LOOKBACK_BLOCKS, 8)).toEqual([])
    expect(prefixStages(Array.from({ length: 30 }, () => ({ type: 'text' })), 3, 0)).toEqual([])
  })
})
