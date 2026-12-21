import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import GoalService from '@deepseek-ai/dsh-goal'
import type { GoalView } from '@deepseek-ai/dsh-goal'
import { LlmAdapter } from '@deepseek-ai/dsh-llm'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import * as goalSession from '../src/index.ts'

const { consecutiveIdleCompactions, MAX_IDLE_COMPACTIONS } = goalSession

/** Request-recording adapter that answers every request with one text block. */
class ScriptedAdapter extends LlmAdapter {
  readonly requests: GenerateOptions[] = []

  constructor(private readonly responses: number) {
    super()
  }

  override async * stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    this.requests.push(options)
    if (this.requests.length > this.responses) throw new Error('ScriptedAdapter: script exhausted')
    yield { type: 'block-start', index: 0, blockType: 'text' }
    yield { type: 'block-end', index: 0, block: { type: 'text', text: `answer ${this.requests.length}` } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}

/** Untyped append: the compaction event types are declared by a package this one does not depend on. */
interface RawAppend {
  append(type: string, data: unknown): unknown
}

/** Append one completed compaction bracket with no progress event inside it. */
function appendCompaction(agent: Agent, n: number): void {
  const session = agent.session as unknown as RawAppend
  session.append('compaction/start', { compactionId: `compaction-${n}`, turn: null })
  session.append('compaction/end', { compactionId: `compaction-${n}`, turn: null })
}

/** A minimal log event of one type; only `type` is read by the detector. */
function event(type: string, seq: number): SessionEvent {
  return { type, seq, time: 0, data: {} } as unknown as SessionEvent
}

interface Harness {
  readonly ctx: Context
  readonly adapter: ScriptedAdapter
  readonly agent: Agent
}

const contexts: Context[] = []

afterEach(async () => {
  await Promise.allSettled(contexts.splice(0).map(context => context.fiber.dispose()))
})

/**
 * Mount a real loop with a scripted model and a controller that runs before
 * the driver on every idle transition and may append compactions there.
 */
async function harness(responses: number, controller: (agent: Agent, idles: number) => void): Promise<Harness> {
  const ctx = new Context()
  contexts.push(ctx)
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(GoalService)
  await ctx.plugin(goalSession)
  await ctx.plugin(AgentLoop, { agents: [] })
  const adapter = new ScriptedAdapter(responses)
  ctx.llm.registerAdapter(['mock'], adapter)
  const agent = ctx.agentLoop.create(SessionId(`livelock-session-${Math.random()}`), {
    provider: 'mock',
    model: 'mock',
  })
  let idles = 0
  ctx.on('agent/status', ({ agent: subject, status }) => {
    if (subject !== agent || status !== 'idle') return
    idles += 1
    controller(agent, idles)
  }, { prepend: true })
  return { ctx, adapter, agent }
}

/** Await a goal projection selected by the caller. */
async function waitForGoal(
  ctx: Context,
  agent: Agent,
  predicate: (goal: GoalView | undefined) => boolean,
): Promise<GoalView | undefined> {
  await vi.waitFor(() => {
    expect(predicate(ctx.goals.get(agent))).toBe(true)
  })
  return ctx.goals.get(agent)
}

describe('compaction livelock guard', () => {
  it('blocks a goal whose rounds keep compacting without progress and sends no further request', async () => {
    // After round two, the session compacts the limit's worth of times with
    // no assistant message or tool result in between.
    const test = await harness(10, (agent, idles) => {
      if (idles === 2) for (let n = 0; n < MAX_IDLE_COMPACTIONS; n++) appendCompaction(agent, n)
    })
    test.ctx.goals.create(test.agent, { objective: 'loop on compaction', maxGoalRounds: 8 })

    const goal = await waitForGoal(test.ctx, test.agent, current => current?.phase === 'blocked')

    expect(goal).toMatchObject({ roundsStarted: 2, activation: 'disarmed' })
    expect(goal?.blockedReason).toEqual({
      code: 'compaction-livelock',
      message: 'Session compacted 5 times in a row without a tool result or assistant message; the limit is 5.',
    })
    expect(test.adapter.requests).toHaveLength(2)
    await test.agent.whenIdle()
    await Promise.resolve()
    expect(test.adapter.requests).toHaveLength(2)
    expect(test.agent.inbox.nextTurn).toHaveLength(0)
    expect(test.agent.session.events.filter(item => item.type === 'user/message'
      && item.data.source.kind === 'goal' && item.data.source.round > 0)).toHaveLength(2)
  })

  it('does not block a long session whose compactions are each followed by progress', async () => {
    const rounds = 12
    const test = await harness(rounds, (agent, idles) => {
      // A compaction after every third round, one shy of the limit after
      // round six; each is followed by the next round's assistant message.
      if (idles % 3 === 0) {
        for (let n = 0; n < (idles === 6 ? MAX_IDLE_COMPACTIONS - 1 : 1); n++) appendCompaction(agent, idles * 10 + n)
      }
    })
    test.ctx.goals.create(test.agent, { objective: 'long session', maxGoalRounds: rounds })

    const goal = await waitForGoal(test.ctx, test.agent, current => current?.phase === 'blocked')

    expect(goal?.blockedReason?.code).toBe('round-limit')
    expect(goal?.roundsStarted).toBe(rounds)
    expect(test.adapter.requests).toHaveLength(rounds)
    expect(test.agent.session.events.filter(item => item.type === 'assistant/message')).toHaveLength(rounds)
  })
})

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

  it('reaches the limit exactly at the boundary', () => {
    const below = Array.from({ length: MAX_IDLE_COMPACTIONS - 1 }, (_unused, i) => event('compaction/end', i))
    const atLimit = [...below, event('compaction/end', MAX_IDLE_COMPACTIONS)]
    expect(consecutiveIdleCompactions(below)).toBe(MAX_IDLE_COMPACTIONS - 1)
    expect(consecutiveIdleCompactions(atLimit)).toBe(MAX_IDLE_COMPACTIONS)
    expect(MAX_IDLE_COMPACTIONS).toBe(5)
  })
})
