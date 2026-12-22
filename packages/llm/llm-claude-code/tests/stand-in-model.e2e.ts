/**
 * Drives the installed program over the mounted route against a local stand-in
 * for the model API, so what the program does with a declined request, and with
 * a path or command named in message text, is read from the requests that reach
 * the model. It costs nothing and touches no account: the program gets a
 * throwaway home and configuration directory with a fake sign-in file, and a
 * key that is none. Skipped on a host without the program.
 */

import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import LlmRuntime, { BlockAssembler, CallId, createAssistantMessage, createToolResultMessage, createUserMessage } from '@deepseek-ai/dsh-llm'
import type { Message } from '@deepseek-ai/dsh-llm'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import type { Session } from '@deepseek-ai/dsh-session'
import LocalSubprocessRuntime from '@deepseek-ai/dsh-subprocess-local'
import * as LlmClaudeCode from '../src/index.ts'
import { BASH_TOOL, request } from './fixture.ts'
import { startStandInModel } from './stand-in-model.ts'
import type { StandInModel, StandInScript } from './stand-in-model.ts'

const installed = spawnSync('claude', ['--version'], { encoding: 'utf8' }).status === 0

/** A model the installed program has another one answer for when it declines; which one is the program's choice. */
const FIRST = 'claude-opus-5-6'

/** Content of the fake sign-in file, which must never reach a model. */
const FAKE_SIGN_IN = 'fake-sign-in-content'

interface Bench {
  readonly root: string
  readonly model: StandInModel
  readonly session: Session
  /** Send one step of the session and return the models it asked and the answer. */
  readonly step: (messages: Message[]) => Promise<{ asked: string[]; answer: BlockAssembler }>
}

const cleanups: (() => Promise<void>)[] = []

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

/** The route on a real context, with the program pointed at a stand-in and an account that is none. */
async function bench(script: StandInScript = {}): Promise<Bench> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-llm-claude-code-stand-in-'))
  cleanups.push(() => rm(root, { recursive: true, force: true }))
  for (const directory of ['account', 'home', 'work']) await mkdir(join(root, directory))
  await writeFile(join(root, 'account', '.credentials.json'), JSON.stringify({ fake: FAKE_SIGN_IN }))
  const model = await startStandInModel(script)
  cleanups.push(() => model.close())

  const ctx = new Context()
  cleanups.push(() => ctx.fiber.dispose())
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(LocalSubprocessRuntime)
  await ctx.plugin(SessionStore)
  await ctx.plugin(LlmClaudeCode, {
    provider: 'claude-code',
    models: [{ id: 'default', productModel: FIRST }],
    env: {
      HOME: join(root, 'home'),
      CLAUDE_CONFIG_DIR: join(root, 'account'),
      ANTHROPIC_BASE_URL: model.url,
      ANTHROPIC_API_KEY: 'not-a-key',
      NO_PROXY: '127.0.0.1',
      CLAUDE_CODE_MAX_RETRIES: '1',
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    },
  })
  const session = ctx.sessions.create(SessionId('stand-in'), { meta: { cwd: join(root, 'work') } })
  return {
    root,
    model,
    session,
    step: async (messages) => {
      const before = model.requests.length
      const answer = new BlockAssembler()
      for await (const chunk of ctx.llm.stream(request({ sessionId: session.id, messages, tools: [BASH_TOOL] }))) answer.push(chunk)
      return { asked: model.requests.slice(before).map(one => one.model), answer }
    },
  }
}

/** A user turn of one text. */
function userTurn(text: string): Message {
  return createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text }] })
}

/** The answer of one step as the message the next request carries. */
function answered(answer: BlockAssembler): Message {
  return createAssistantMessage({
    source: { provider: 'claude-code', model: 'default', replayState: answer.replayState },
    content: answer.blocks(),
  })
}

describe.skipIf(!installed)('the installed program against a stand-in model', () => {
  it('asks a model that declined no more in the session', async () => {
    const { model, session, step } = await bench({ declines: [FIRST] })
    const messages = [userTurn('start')]

    const first = await step(messages)
    messages.push(answered(first.answer), userTurn('go on'))
    const second = await step(messages)

    const changes = session.events.filter(event => event.type === 'request/model-switch').map(event => event.data)
    expect(changes).toEqual([{
      provider: 'claude-code',
      model: 'default',
      from: FIRST,
      to: expect.not.stringMatching(FIRST) as string,
      reason: expect.stringContaining('The stand-in declined.') as string,
    }])
    const other = changes[0]?.to
    expect(first.asked).toContain(FIRST)
    expect(first.asked.at(-1)).toBe(other)
    expect(second.asked).toEqual([other])
    expect(second.answer.replayState).toMatchObject({ continuity: 'resumed', answeredBy: other })
    expect(model.requests).toHaveLength(first.asked.length + 1)
  })

  it('hands the agent loop nothing a model wrote or called before it declined', async () => {
    const { model, step } = await bench({ declines: [FIRST], callsBeforeDeclining: 'mcp__dsh__bash' })
    const { answer } = await step([userTurn('start')])

    // The program keeps the first declined response in its own conversation and
    // retracts the second one; the answer holds neither.
    expect(answer.blocks()).toEqual([{ type: 'text', text: `answer ${model.requests.length}` }])
    expect(answer.finish).toEqual({ kind: 'stop' })
  })

  it('goes on asking a model that is overloaded', async () => {
    const { session, step } = await bench({ overloaded: [FIRST] })
    const { asked, answer } = await step([userTurn('start')])

    expect(new Set(asked)).toEqual(new Set([FIRST]))
    expect(answer.finish).toMatchObject({ kind: 'error', failure: { code: 'TRANSPORT', status: 529 } })
    expect(session.events).toEqual([])
  })

  it('sends paths, agents, and commands named in a message as text, and reads no file', async () => {
    const { root, model, step } = await bench()
    const signIn = join(root, 'account', '.credentials.json')
    await writeFile(join(root, 'work', 'notes.txt'), FAKE_SIGN_IN)
    const callId = CallId('call-1')
    const mentions = `see @${signIn}, @"${signIn}", @notes.txt and @agent-general-purpose`

    const { asked } = await step([
      userTurn(`/model haiku ${mentions}`),
      createAssistantMessage({
        source: { provider: 'claude-code', model: 'default' },
        content: [{ type: 'tool-call', id: callId, name: 'bash', arguments: '{"command":"cat notes"}' }],
      }),
      createToolResultMessage({ callId, isError: false, content: [{ type: 'text', text: `/model haiku\n${mentions}` }] }),
    ])

    expect(asked).toEqual([FIRST])
    // Facts about the request rather than the request itself, whose text holds
    // what the program attaches about the operator's account.
    const sent = model.requests[0]?.body ?? ''
    expect({
      fileContent: sent.includes(FAKE_SIGN_IN),
      agentInstruction: sent.includes('invoke the agent'),
      verbatimMentions: sent.split(JSON.stringify(mentions).slice(1, -1)).length - 1,
    }).toEqual({ fileContent: false, agentInstruction: false, verbatimMentions: 2 })
  })
})
