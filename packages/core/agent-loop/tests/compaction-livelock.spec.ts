import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import LlmRuntime, { createUserMessage } from '@deepseek-ai/dsh-llm'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { MAX_IDLE_COMPACTIONS, consecutiveIdleCompactions } from '../src/compaction-livelock.ts'
import { MockAdapter, textResponse } from './mock-adapter.ts'

/** Untyped append: the compaction event types are declared by a package this one does not depend on. */
interface RawAppend {
  append(type: string, data: unknown): unknown
}

/** A minimal log event of one type; only `type` is read by the detector. */
function event(type: string, seq: number): SessionEvent {
  return { type, seq, time: 0, data: {} } as unknown as SessionEvent
}

/** Append one completed compaction bracket with no progress event inside it. */
function appendCompaction(agent: Agent, n: number): void {
  const session = agent.session as unknown as RawAppend
  session.append('compaction/start', { compactionId: `compaction-${n}`, turn: null })
  session.append('compaction/end', { compactionId: `compaction-${n}`, turn: null })
}

const contexts: Context[] = []

afterEach(async () => {
  await Promise.allSettled(contexts.splice(0).map(context => context.fiber.dispose()))
})

async function harness(adapter: MockAdapter, id: string): Promise<{ ctx: Context; agent: Agent }> {
  const ctx = new Context()
  contexts.push(ctx)
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(SessionStore)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(AgentLoop, { agents: [] })
  ctx.llm.registerAdapter(['mock'], adapter)
  const agent = ctx.agentLoop.create(SessionId(id), { provider: 'mock', model: 'mock' })
  return { ctx, agent }
}

async function runTurn(agent: Agent, text: string): Promise<void> {
  agent.followup(createUserMessage({ content: [{ type: 'text', text }], source: { kind: 'user' } }))
  await agent.whenIdle()
}

describe('consecutiveIdleCompactions', () => {
  it('is zero for an empty log', () => {
    expect(consecutiveIdleCompactions([])).toBe(0)
  })

  it('counts compaction ends and ignores other event types', () => {
    const log = [event('compaction/start', 0), event('compaction/end', 1), event('turn/start', 2),
      event('compaction/start', 3), event('compaction/end', 4)]
    expect(consecutiveIdleCompactions(log)).toBe(2)
  })

  it('counts every compaction end when the log has no progress event', () => {
    expect(consecutiveIdleCompactions([event('compaction/end', 0), event('compaction/end', 1)])).toBe(2)
  })

  it('resets at a tool result', () => {
    const log = [event('compaction/end', 0), event('compaction/end', 1), event('tool/result', 2), event('compaction/end', 3)]
    expect(consecutiveIdleCompactions(log)).toBe(1)
    expect(consecutiveIdleCompactions(log.slice(0, 3))).toBe(0)
  })

  it('resets at an assistant message', () => {
    const log = [event('compaction/end', 0), event('assistant/message', 1), event('compaction/end', 2),
      event('compaction/end', 3)]
    expect(consecutiveIdleCompactions(log)).toBe(2)
    expect(consecutiveIdleCompactions(log.slice(0, 2))).toBe(0)
  })

  it('has a limit of 5', () => {
    expect(MAX_IDLE_COMPACTIONS).toBe(5)
  })
})

describe('agent compaction-livelock guard', () => {
  it('reports a readable error and sends no request after five compactions without progress', async () => {
    const adapter = new MockAdapter([textResponse('unused')])
    const { ctx, agent } = await harness(adapter, 'livelock-stop')
    const errors: unknown[] = []
    ctx.on('agent/error', ({ error }) => { errors.push(error) })
    for (let n = 0; n < MAX_IDLE_COMPACTIONS; n++) appendCompaction(agent, n)

    await runTurn(agent, 'go')

    expect(errors).toHaveLength(1)
    expect((errors[0] as Error).message).toBe(
      'agent "livelock-stop": session compacted 5 times in a row without a tool result or assistant message; the limit is 5.',
    )
    expect(adapter.requests).toHaveLength(0)
  })

  it('still runs after four compactions without progress', async () => {
    const adapter = new MockAdapter([textResponse('ok')])
    const { ctx, agent } = await harness(adapter, 'livelock-below')
    const errors: unknown[] = []
    ctx.on('agent/error', ({ error }) => { errors.push(error) })
    for (let n = 0; n < MAX_IDLE_COMPACTIONS - 1; n++) appendCompaction(agent, n)

    await runTurn(agent, 'go')

    expect(errors).toHaveLength(0)
    expect(adapter.requests).toHaveLength(1)
  })

  it('does not stop a long session whose compactions are each followed by an assistant message', async () => {
    const turns = 15
    const adapter = new MockAdapter(Array.from({ length: turns }, () => textResponse('ok')))
    const { ctx, agent } = await harness(adapter, 'livelock-long')
    const errors: unknown[] = []
    ctx.on('agent/error', ({ error }) => { errors.push(error) })

    for (let turn = 1; turn <= turns; turn++) {
      // A compaction after every third answer, four on turn six: one shy of the limit.
      if (turn % 3 === 0) {
        for (let n = 0; n < (turn === 6 ? MAX_IDLE_COMPACTIONS - 1 : 1); n++) appendCompaction(agent, turn * 10 + n)
      }
      await runTurn(agent, `turn ${turn}`)
    }

    expect(errors).toHaveLength(0)
    expect(adapter.requests).toHaveLength(turns)
    expect(agent.session.events.filter(item => item.type === 'assistant/message')).toHaveLength(turns)
  })
})

describe('agent maintenance admission', () => {
  it('refuses a second maintenance job while one is active', async () => {
    const { agent } = await harness(new MockAdapter([]), 'maintenance-double')
    const started = Promise.withResolvers<undefined>()
    const finish = Promise.withResolvers<undefined>()
    const first = agent.runMaintenance(async () => {
      started.resolve(undefined)
      await finish.promise
    })
    await started.promise

    expect(() => agent.runMaintenance(() => Promise.resolve())).toThrow('already has active work')
    finish.resolve(undefined)
    await first
  })
})
