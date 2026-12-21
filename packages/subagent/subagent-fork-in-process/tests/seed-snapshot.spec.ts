import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { SessionId } from '@deepseek-ai/dsh-session'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import InvariantRegistry from '@deepseek-ai/dsh-invariants'
import * as SessionInvariant from '@deepseek-ai/dsh-session/invariant'
import * as AgentInvariant from '@deepseek-ai/dsh-agent/invariant'
import * as AgentLoopInvariant from '@deepseek-ai/dsh-agent-loop/invariant'
import SubagentRuntime from '@deepseek-ai/dsh-subagent'
import { defineContentToolFixture } from '@deepseek-ai/dsh-tools'
import { MockAdapter, textResponse, toolCallResponse } from '../../../core/agent-loop/tests/mock-adapter.ts'
import * as fork from '../src/index.ts'

type Script = ConstructorParameters<typeof MockAdapter>[0]

async function setup(script: Script) {
  const ctx = new Context()
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(InvariantRegistry)
  await ctx.plugin(SessionInvariant)
  await ctx.plugin(AgentInvariant)
  await ctx.plugin(AgentLoopInvariant)
  await ctx.plugin(AgentLoop, { agents: [] })
  await ctx.plugin(SubagentRuntime)
  await ctx.plugin(fork, { providerName: 'fork' })
  const adapter = new MockAdapter(script)
  ctx.llm.registerAdapter(['mock'], adapter)
  const parent = ctx.agentLoop.create(SessionId('parent'), { provider: 'mock', model: 'mock' })
  return { ctx, parent, adapter }
}

function userMessage(content: string) {
  return createUserMessage({ content: [{ type: 'text', text: content }], source: { kind: 'user' } })
}

describe('dsh-subagent-fork-in-process seed snapshot', () => {
  it('keeps parent events logged after the fork out of the running child and its next model request', async () => {
    // Script order follows wall-clock model calls: parent turn 1, the child's tool-call step
    // (held open by the gated tool), parent turn 2 (completed while the child is held), then
    // the child's next model request.
    const { ctx, parent, adapter } = await setup([
      textResponse('parent answer one'),
      toolCallResponse('c1', 'gate_tool', {}),
      textResponse('parent answer two'),
      textResponse('child final'),
    ])
    let childInTool!: () => void
    const entered = new Promise<void>((resolve) => { childInTool = resolve })
    let releaseTool!: () => void
    const gate = new Promise<void>((resolve) => { releaseTool = resolve })
    ctx.tools.register(defineContentToolFixture({
      name: 'gate_tool',
      description: 'Holds the child mid-turn until the test releases it.',
      parameters: {},
      execute: async () => {
        childInTool()
        await gate
        return [{ type: 'text', text: 'gate released' }]
      },
    }))

    parent.followup(userMessage('early parent question'))
    await parent.whenIdle()
    const seedLength = parent.session.events.length

    const run = await ctx.subagents.start('fork', {
      signal: new AbortController().signal,
      prompt: [{ type: 'text', text: 'child task' }],
      parent,
    })
    await entered
    const child = ctx.agents.get(run.id)!
    expect(child.session.header.seedLength).toBe(seedLength)

    // While the child is still running: complete another parent turn, then append a user message.
    parent.followup(userMessage('late parent question'))
    await parent.whenIdle()
    parent.session.append('user/message', userMessage('late parent note'), { surfaceOp: 'append' })
    const parentTexts = JSON.stringify(parent.session.events)
    expect(parentTexts).toContain('late parent question')
    expect(parentTexts).toContain('parent answer two')
    expect(parentTexts).toContain('late parent note')
    expect(parent.session.events.length).toBeGreaterThan(seedLength + 2)

    releaseTool()
    const result = await run.result
    expect(result.stopReason).toBe('completed')

    // The child session carries only the seed plus its own events.
    const childEvents = JSON.stringify(child.session.events)
    expect(childEvents).toContain('early parent question')
    expect(childEvents).toContain('child task')
    for (const later of ['late parent question', 'parent answer two', 'late parent note']) {
      expect(childEvents).not.toContain(later)
    }
    expect(child.session.events.slice(0, seedLength)).toEqual(parent.session.events.slice(0, seedLength))

    // The child's next model request (after the gate) is built from the snapshot only.
    const childNextRequest = adapter.requests.at(-1)!
    const requestMessages = JSON.stringify(childNextRequest.messages)
    expect(requestMessages).toContain('early parent question')
    expect(requestMessages).toContain('gate released')
    for (const later of ['late parent question', 'parent answer two', 'late parent note']) {
      expect(requestMessages).not.toContain(later)
    }
    await run.dispose()
  })
})
