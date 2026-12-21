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
import * as goalSession from '../src/index.ts'
import type { Config } from '../src/index.ts'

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
 * Mount a real loop with a scripted model, the driver loaded with `config`,
 * and a controller that runs before the driver on every idle transition.
 */
async function harness(
  config: Config | undefined,
  responses: number,
  controller: (agent: Agent, idles: number) => void,
): Promise<Harness> {
  const ctx = new Context()
  contexts.push(ctx)
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(GoalService)
  await ctx.plugin(goalSession, config)
  await ctx.plugin(AgentLoop, { agents: [] })
  const adapter = new ScriptedAdapter(responses)
  ctx.llm.registerAdapter(['mock'], adapter)
  const agent = ctx.agentLoop.create(SessionId(`livelock-config-session-${Math.random()}`), {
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

/** After round two, the session compacts twice with no progress event in between. */
function twoIdleCompactions(agent: Agent, idles: number): void {
  if (idles === 2) for (let n = 0; n < 2; n++) appendCompaction(agent, n)
}

describe('compaction livelock guard configuration', () => {
  it('blocks after two idle compactions under { maxIdleCompactions: 2 } and sends no further request', async () => {
    const test = await harness({ maxIdleCompactions: 2 }, 10, twoIdleCompactions)
    test.ctx.goals.create(test.agent, { objective: 'loop on compaction', maxGoalRounds: 8 })

    const goal = await waitForGoal(test.ctx, test.agent, current => current?.phase === 'blocked')

    expect(goal).toMatchObject({ roundsStarted: 2, activation: 'disarmed' })
    expect(goal?.blockedReason).toEqual({
      code: 'compaction-livelock',
      message: 'Session compacted 2 times in a row without a tool result or assistant message; the limit is 2.',
    })
    expect(test.adapter.requests).toHaveLength(2)
    await test.agent.whenIdle()
    await Promise.resolve()
    expect(test.adapter.requests).toHaveLength(2)
    expect(test.agent.inbox.nextTurn).toHaveLength(0)
  })

  it('does not block the same log under the default limit', async () => {
    const rounds = 4
    const test = await harness(undefined, rounds, twoIdleCompactions)
    test.ctx.goals.create(test.agent, { objective: 'same log, default limit', maxGoalRounds: rounds })

    const goal = await waitForGoal(test.ctx, test.agent, current => current?.phase === 'blocked')

    expect(goal?.blockedReason?.code).toBe('round-limit')
    expect(goal?.roundsStarted).toBe(rounds)
    expect(test.adapter.requests).toHaveLength(rounds)
  })

  it('names the effective limit when the default is raised', async () => {
    const test = await harness({ maxIdleCompactions: 7 }, 10, (agent, idles) => {
      if (idles === 1) for (let n = 0; n < 7; n++) appendCompaction(agent, n)
    })
    test.ctx.goals.create(test.agent, { objective: 'raised limit', maxGoalRounds: 8 })

    const goal = await waitForGoal(test.ctx, test.agent, current => current?.phase === 'blocked')

    expect(goal?.blockedReason?.message).toBe(
      'Session compacted 7 times in a row without a tool result or assistant message; the limit is 7.',
    )
  })

  it.each([0, 1.5, -1, Number.NaN])('rejects plugin load for maxIdleCompactions %s', async (value) => {
    await expect(harness({ maxIdleCompactions: value }, 1, () => {})).rejects.toThrow(/maxIdleCompactions/)
  })

  it('does not stop a long session whose compactions are each followed by progress', async () => {
    const rounds = 10
    const test = await harness({ maxIdleCompactions: 2 }, rounds, (agent, idles) => {
      // One compaction after every round, each followed by the next round's assistant message.
      if (idles < rounds) appendCompaction(agent, idles)
    })
    test.ctx.goals.create(test.agent, { objective: 'long session', maxGoalRounds: rounds })

    const goal = await waitForGoal(test.ctx, test.agent, current => current?.phase === 'blocked')

    expect(goal?.blockedReason?.code).toBe('round-limit')
    expect(goal?.roundsStarted).toBe(rounds)
    expect(test.adapter.requests).toHaveLength(rounds)
  })
})
