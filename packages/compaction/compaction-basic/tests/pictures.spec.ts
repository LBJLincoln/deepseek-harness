import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { AttachmentId } from '@deepseek-ai/dsh-attachment'
import BasicCompactionEngine from '@deepseek-ai/dsh-compaction-basic'
import type { SummaryResult } from '@deepseek-ai/dsh-compaction-basic/src/summarizer.ts'
import LlmRuntime, { createAssistantMessage, createUserMessage, LlmAdapter } from '@deepseek-ai/dsh-llm'
import type { LlmResolvedModelInfo, StreamChunk } from '@deepseek-ai/dsh-llm'
import { Session, SessionId } from '@deepseek-ai/dsh-session'
import TokenMeter from '@deepseek-ai/dsh-token-meter'

const ROUTE = { provider: 'mock', model: 'mock' }

class SmallWindowAdapter extends LlmAdapter {
  override resolveModel(provider: string, model: string): Promise<LlmResolvedModelInfo> {
    return Promise.resolve({ provider, id: model, name: model, context: { contextWindow: 20_000 } })
  }

  override async * stream(): AsyncIterable<StreamChunk> {
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}

class FixedSummaryEngine extends BasicCompactionEngine {
  override summarize(): Promise<SummaryResult> {
    return Promise.resolve({ ...ROUTE, summary: [{ type: 'text', text: 'what the pictures showed' }] })
  }
}

/** Turns of a few words that each show one screenshot of 1280 by 1600 pixels. */
function screenshots(turns: number): Session {
  const session = Session.create(SessionId('screenshots'))
  for (let turn = 1; turn <= turns; turn += 1) {
    session.append('turn/start', { turn })
    session.append('user/message', createUserMessage({
      source: { kind: 'user' },
      content: [{
        type: 'image',
        attachment: { attachmentId: AttachmentId(`sha256:${'a'.repeat(64)}`), mediaType: 'image/png', bytes: 1, width: 1280, height: 1600 },
      }],
    }), { surfaceOp: 'append' })
    session.append('step/start', { turn, step: 1 })
    if (turn === 1) session.append('request/header', { header: { config: ROUTE }, reason: 'initial' })
    session.append('assistant/message', {
      turn, step: 1, message: createAssistantMessage({ source: ROUTE, content: [{ type: 'text', text: 'seen' }] }),
    }, { surfaceOp: 'append' })
    session.append('step/end', { turn, step: 1 })
    session.append('turn/end', { turn, reason: { kind: 'completed' } })
  }
  session.append('turn/start', { turn: turns + 1 })
  return session
}

describe('a conversation whose window is filled by pictures', () => {
  it('is condensed, and keeps the last pictures', async () => {
    const ctx = new Context()
    void new LlmRuntime(ctx)
    void new TokenMeter(ctx)
    ctx.llm.registerAdapter([ROUTE.provider], new SmallWindowAdapter())
    const session = screenshots(8)
    const result = await new FixedSummaryEngine(ctx, { auto: false })
      .compactIfNeeded({ session, options: ROUTE } as Agent, 'pressure', new AbortController().signal)

    expect(result).not.toBeNull()
    const shown = session.surface.nodes.filter((seq) => {
      const event = session.events[seq]
      return event?.type === 'user/message' && event.data.content.some(block => block.type === 'image')
    })
    expect(shown).toHaveLength(2)
  })
})
