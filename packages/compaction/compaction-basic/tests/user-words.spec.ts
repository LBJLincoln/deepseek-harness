/**
 * The user's own messages in a checkpoint: which ones are found behind a
 * replaced span, how they fit into a length, and that they stay word for word
 * through one compaction after another.
 */

import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { compactCheckpointSource, CompactionId } from '@deepseek-ai/dsh-compaction'
import LlmRuntime, { createMessage, createUserMessage } from '@deepseek-ai/dsh-llm'
import type { ContentBlock, MessageSource } from '@deepseek-ai/dsh-llm'
import { Session, SessionId } from '@deepseek-ai/dsh-session'
import TokenMeter from '@deepseek-ai/dsh-token-meter'
import { BasicCompactionEngine } from '../src/index.ts'
import type { BasicCompactionConfig } from '../src/index.ts'
import type { SummaryResult } from '../src/summarizer.ts'
import { fitUserWords, frameUserWords, replacedUserTexts } from '../src/user-words.ts'

const TASK = 'Build the page exactly as said here: seven rows, no colors, ends with "ready".'

/** Compacts with a fixed summary and no model. */
class FixedSummaryEngine extends BasicCompactionEngine {
  summary = 'FIRST SUMMARY'

  protected override summarize(): Promise<SummaryResult> {
    return Promise.resolve({ summary: [{ type: 'text', text: this.summary }], provider: 'p', model: 'm' })
  }
}

function engine(config: BasicCompactionConfig = {}): FixedSummaryEngine {
  const ctx = new Context()
  void new LlmRuntime(ctx)
  void new TokenMeter(ctx)
  return new FixedSummaryEngine(ctx, { auto: false, ...config })
}

/** A session inside an open turn. */
function opened(): Session {
  const session = Session.create(SessionId('words'))
  session.append('turn/start', { turn: 1 })
  return session
}

/** Append one message of the user, or of another source, and return its seq. */
function say(session: Session, content: string | ContentBlock[], source: MessageSource = { kind: 'user' }): number {
  return session.append('user/message', createUserMessage({
    content: typeof content === 'string' ? [{ type: 'text', text: content }] : content,
    source,
  }), { surfaceOp: 'append' }).seq
}

/** Append a long answer of the assistant, which makes a span worth replacing. */
function work(session: Session, step: number): number {
  session.append('step/start', { turn: 1, step })
  const { seq } = session.append('assistant/message', {
    turn: 1,
    step,
    message: createMessage({
      role: 'assistant',
      content: [{ type: 'text', text: `work ${step} `.repeat(400) }],
      source: { kind: 'model', provider: 'p', model: 'm' },
    }),
  }, { surfaceOp: 'append' })
  session.append('step/end', { turn: 1, step })
  return seq
}

/** The text of the first message the model sees. */
function headText(session: Session): string {
  return (session.deriveMessages()[0]?.content ?? []).map(block => block.type === 'text' ? block.text : '').join('\n')
}

const agentOf = (session: Session): Agent => ({ session, options: {} }) as Agent

describe('the user\'s words in a checkpoint', () => {
  it('stay word for word through several compactions, beside a summary that replaces the last one', async () => {
    const compact = engine()
    const session = opened()
    const task = say(session, TASK)
    await compact.compactRegion(task, work(session, 1), agentOf(session))
    expect(headText(session)).toContain(`<user-message>\n${TASK}\n</user-message>`)

    const second = say(session, 'And eight rows, not seven.')
    compact.summary = 'LATER SUMMARY'
    const last = work(session, 2)
    expect(second).toBeLessThan(last)
    await compact.compactRegion(session.surface.nodes[0]!, last, agentOf(session))
    const text = headText(session)

    expect(text.split(TASK)).toHaveLength(2)
    expect(text.indexOf(TASK)).toBeLessThan(text.indexOf('And eight rows, not seven.'))
    expect(text).toContain('LATER SUMMARY')
    expect(text).not.toContain('FIRST SUMMARY')
    expect(text.trimEnd()).toMatch(/<\/compacted-summary>$/)
  })

  it('leave the summary alone in charge when the policy keeps none, and when they would undo the cut', async () => {
    const without = opened()
    await engine({ userMessageChars: 0 }).compactRegion(say(without, TASK), work(without, 1), agentOf(without))
    expect(headText(without)).not.toContain('<user-message>')

    // The summary is nearly as long as the span, so the words beside it would make the checkpoint longer.
    const compact = engine()
    const tight = opened()
    const [start, end] = [say(tight, TASK), work(tight, 1)]
    compact.summary = 's'.repeat(2_440)
    await compact.compactRegion(start, end, agentOf(tight))
    expect(headText(tight)).not.toContain('<user-message>')
    expect(headText(tight)).toContain(compact.summary)
  })

  it('take at most one character for each token the checkpoint replaces, their tags included', async () => {
    const session = opened()
    const start = say(session, 'u'.repeat(8_000))
    const result = await engine().compactRegion(start, work(session, 1), agentOf(session))
    const [message = ''] = /<user-message>[^]*<\/user-message>/.exec(headText(session)) ?? []

    expect(`\n\n${message}`).toHaveLength(result.shadowedTokenCount)
    const kept = /u+/.exec(message.slice('<user-message>'.length))?.[0].length ?? 0
    expect(message).toContain(`u\n[... ${8_000 - kept} more characters of this message are left to the summary ...]`)
  })
})

describe('replacedUserTexts', () => {
  it('takes the text of the user\'s messages alone, in order', () => {
    const session = opened()
    const seqs = [
      say(session, [{ type: 'text', text: 'one ' }, { type: 'text', text: 'message' }]),
      say(session, 'a reminder', { kind: 'plugin', plugin: 'fixture' }),
      work(session, 1),
      say(session, ''),
      // A checkpoint that names no source, as a log from before that record has it.
      say(session, 'an old checkpoint', compactCheckpointSource(CompactionId('old'))),
      say(session, 'last'),
    ]
    expect(replacedUserTexts(session, seqs)).toEqual(['one message', 'last'])
  })
})

describe('fitUserWords', () => {
  /** Length of messages in a checkpoint: each with its tags and the blank line before it. */
  const lengthOf = (texts: readonly string[]): number =>
    texts.reduce((total, text) => total + Array.from(`\n\n<user-message>\n${text}\n</user-message>`).length, 0)
  const cut = /^(.)\1*\n\[\.\.\. (\d+) more characters of this message are left to the summary \.\.\.\]$/u

  it('keeps everything that fits', () => {
    const texts = ['abc', 'de']
    expect(fitUserWords(texts, lengthOf(texts))).toEqual({ texts, omitted: 0 })
    expect(fitUserWords([], 5)).toEqual({ texts: [], omitted: 0 })
  })

  it('leaves room for the messages that change a long task, and for the task before a long message', () => {
    const long = fitUserWords(['t'.repeat(5_000), 'and eight rows', 'stop'], 1_000)
    expect(long).toMatchObject({ texts: [expect.stringMatching(cut), 'and eight rows', 'stop'], omitted: 0 })
    expect(fitUserWords(['the task', 'p'.repeat(5_000)], 1_000)).toMatchObject({ texts: ['the task', expect.stringMatching(cut)], omitted: 0 })
    // Two long ones have half of it each.
    const [first = '', last = ''] = fitUserWords(['t'.repeat(5_000), 'p'.repeat(5_000)], 1_000).texts
    expect([lengthOf([first]), lengthOf([last])]).toEqual([500, 500])
  })

  it('gives up the older ones of the later messages first', () => {
    const { texts, omitted } = fitUserWords(['task', 'a'.repeat(400), 'b'.repeat(400), 'c'.repeat(400)], 1_000)
    expect(texts).toEqual(['task', 'b'.repeat(400), 'c'.repeat(400)])
    expect(omitted).toBe(1)
  })

  it('never grows past the length, whatever the messages are', () => {
    for (const budget of [0, 1, 33, 34, 120, 121, 500, 4_000]) {
      for (const messages of [['x'], ['ok', 'yes', 'no'], Array.from({ length: 300 }, () => 'ok'), ['😀'.repeat(300), 'y'.repeat(300)]]) {
        const { texts, omitted } = fitUserWords(messages, budget)
        expect(lengthOf(texts)).toBeLessThanOrEqual(budget)
        expect(texts.length + omitted).toBe(messages.length)
      }
    }
  })

  it('counts Unicode code points', () => {
    const [text = ''] = fitUserWords(['😀'.repeat(300)], 200).texts
    expect(Array.from(text).filter(point => point === '😀')).toHaveLength(300 - Number(cut.exec(text)?.[2]))
    expect(lengthOf([text])).toBe(200)
  })
})

describe('frameUserWords', () => {
  it('says how many messages only the summary speaks for, and nothing at all without words', () => {
    expect(frameUserWords({ texts: [], omitted: 2 })).toBe('')
    expect(frameUserWords({ texts: ['a', 'b'], omitted: 0 })).toBe([
      'The user\'s messages from that span follow word for word, oldest first; where the summary differs from them, they are right.',
      '<user-message>\na\n</user-message>',
      '<user-message>\nb\n</user-message>',
    ].join('\n\n'))
    expect(frameUserWords({ texts: ['a'], omitted: 2 }))
      .toContain('they are right. 2 more are left out here; the summary alone speaks for them.')
  })
})
