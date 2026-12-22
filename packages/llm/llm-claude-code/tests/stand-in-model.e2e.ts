/**
 * Drives the installed program over the mounted route against a local stand-in
 * for the model API, so what the program does with a declined request, with a
 * path or command named in message text, with pictures, and with a conversation
 * near its limit is read from the requests that reach the model. It costs
 * nothing and touches no account: the program gets a throwaway home and configuration directory with a fake sign-in file, and a
 * key that is none. Skipped on a host without the program.
 */

import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import type { AttachmentStore, ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import LocalAttachmentStore from '@deepseek-ai/dsh-attachment-local'
import LlmRuntime, { BlockAssembler, CallId, createAssistantMessage, createToolResultMessage, createUserMessage } from '@deepseek-ai/dsh-llm'
import type { Message } from '@deepseek-ai/dsh-llm'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import type { Session } from '@deepseek-ai/dsh-session'
import LocalSubprocessRuntime from '@deepseek-ai/dsh-subprocess-local'
import * as LlmClaudeCode from '../src/index.ts'
import { BASH_TOOL, request } from './fixture.ts'
import { startStandInModel } from './stand-in-model.ts'
import type { StandInBlock, StandInModel, StandInScript } from './stand-in-model.ts'

const installed = spawnSync('claude', ['--version'], { encoding: 'utf8' }).status === 0

/** A model the installed program has another one answer for when it declines; which one is the program's choice. */
const FIRST = 'claude-opus-5-6'

/** Content of the fake sign-in file, which must never reach a model. */
const FAKE_SIGN_IN = 'fake-sign-in-content'

interface Bench {
  readonly root: string
  readonly model: StandInModel
  readonly session: Session
  /** The durable store the route reads pictures from. */
  readonly attachments: AttachmentStore
  /** Send one step of the session, or an auxiliary request of it, and return the models it asked and the answer. */
  readonly step: (messages: Message[], purpose?: 'compaction') => Promise<{ asked: string[]; answer: BlockAssembler }>
  /** The context window the seam resolves for the route's one model. */
  readonly window: () => Promise<number | undefined>
}

const cleanups: (() => Promise<void>)[] = []

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

/** The route on a real context, with the program pointed at a stand-in and an account that is none. */
async function bench(script: StandInScript = {}): Promise<Bench> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-llm-claude-code-stand-in-'))
  cleanups.push(() => rm(root, { recursive: true, force: true }))
  for (const directory of ['account', 'home', 'temporary', 'work']) await mkdir(join(root, directory))
  await writeFile(join(root, 'account', '.credentials.json'), JSON.stringify({ fake: FAKE_SIGN_IN }))
  const model = await startStandInModel(script)
  cleanups.push(() => model.close())

  const ctx = new Context()
  cleanups.push(() => ctx.fiber.dispose())
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(LocalSubprocessRuntime)
  await ctx.plugin(SessionStore)
  await ctx.plugin(LocalAttachmentStore, { dshHome: join(root, 'dsh') })
  await ctx.plugin(LlmClaudeCode, {
    provider: 'claude-code',
    models: [{ id: 'default', productModel: FIRST }],
    env: {
      HOME: join(root, 'home'),
      CLAUDE_CONFIG_DIR: join(root, 'account'),
      // The program keeps copies of pictures there and never removes them.
      CLAUDE_CODE_TMPDIR: join(root, 'temporary'),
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
    attachments: ctx.attachments,
    window: async () => (await ctx.llm.resolveModelInfo('claude-code', 'default')).context?.contextWindow,
    step: async (messages, purpose) => {
      const before = model.requests.length
      const answer = new BlockAssembler()
      const asked = request({ sessionId: session.id, messages, tools: [BASH_TOOL], ...purpose === undefined ? {} : { purpose } })
      for await (const chunk of ctx.llm.stream(asked)) answer.push(chunk)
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

/** One length-prefixed, checksummed part of a PNG file. */
function pngChunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type), data])
  const [length, checksum] = [Buffer.alloc(4), Buffer.alloc(4)]
  length.writeUInt32BE(data.length)
  checksum.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, checksum])
}

/**
 * A color PNG of the given size.
 * @param noisy - whether its pixels follow no pattern, which leaves a file about as large as its pixels.
 */
function png(width: number, height: number, noisy = false): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2], 8)
  const pixels = Buffer.alloc(height * (width * 3 + 1))
  let state = 1
  for (let at = 0; at < pixels.length; at += 1) {
    state = (state * 48271) % 2147483647
    // Every row starts with the number of its filter, which is none.
    if (at % (width * 3 + 1) !== 0) pixels[at] = noisy ? state : at
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(pixels)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

/**
 * The line before and the line after one picture in what a request showed the
 * model, or `undefined` for a request that holds no block with those bytes.
 * Other text is left out: the program attaches facts about the operator's
 * account to a request, which no failure message may print.
 */
function linesAround(shown: readonly StandInBlock[], bytes: Buffer): readonly (string | undefined)[] | undefined {
  const place = shown.findIndex(block => block.source?.data === bytes.toString('base64'))
  if (place < 0) return undefined
  return [shown[place - 1]?.text?.trimEnd().split('\n').at(-1), shown[place + 1]?.text?.split('\n')[0]]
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

  it.each(['tokens', 'bytes', 'pictures'] as const)('reports a conversation refused for its size in %s as context overflow', async (tooLarge) => {
    const { attachments, step } = await bench({ tooLarge })
    const chart = await attachments.saveImage({ data: png(40, 30), mediaType: 'image/png' })
    const { answer } = await step([createUserMessage({ source: { kind: 'user' }, content: [{ type: 'image', attachment: chart }] })])

    expect(answer.finish).toMatchObject({ kind: 'error', failure: { code: 'CONTEXT_WINDOW_EXCEEDED' } })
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

  it('shows the model the stored bytes of each picture at its place, in a fresh and in a resumed query', async () => {
    const { model, attachments, session, step } = await bench()
    const chart = png(40, 30)
    const photo = png(30, 40)
    const messages: Message[] = [createUserMessage({
      source: { kind: 'user' },
      content: [
        { type: 'text', text: 'before' },
        { type: 'image', attachment: await attachments.saveImage({ data: chart, mediaType: 'image/png' }) },
        { type: 'text', text: 'after' },
      ],
    })]

    const first = await step(messages)
    messages.push(answered(first.answer), createToolResultMessage({
      callId: CallId('call-1'),
      isError: false,
      content: [
        { type: 'text', text: 'the file' },
        { type: 'image', attachment: await attachments.saveImage({ data: photo, mediaType: 'image/png' }) },
      ],
    }))
    const second = await step(messages)

    const [fresh, resumed] = model.requests.map(one => one.shown)
    expect(second.answer.replayState).toMatchObject({ continuity: 'resumed' })
    expect(linesAround(fresh ?? [], chart)).toEqual(['before', 'after'])
    expect(linesAround(resumed ?? [], chart)).toEqual(['before', 'after'])
    expect(linesAround(resumed ?? [], photo)).toEqual(['the file', '</dsh-tool-result>'])
    expect(resumed?.flatMap(block => block.source === undefined ? [] : [block.source.data])).toEqual([chart.toString('base64'), photo.toString('base64')])
    expect(session.events).toEqual([])
  })

  it.each([
    ['shown at their own size', (index: number) => png(20 + index, 20)],
    ['the model reads at a smaller size only', (index: number) => png(1280, 2400 + index)],
  ])('stores a step with many pictures %s in stages, and the conversation holds each of them once', async (_label, draw) => {
    const { model, attachments, step } = await bench()
    const drawn = Array.from({ length: 8 }, (_, index) => draw(index))
    const messages = [userTurn('start')]
    messages.push(answered((await step(messages)).answer))
    for (const [index, data] of drawn.entries()) {
      const attachment = await attachments.saveImage({ data, mediaType: 'image/png' })
      messages.push(createToolResultMessage({
        callId: CallId(`call-${index}`),
        isError: false,
        content: [{ type: 'text', text: `the file ${index}` }, { type: 'image', attachment }],
      }))
    }
    const { answer } = await step(messages)
    messages.push(answered(answer), userTurn('go on'))
    await step(messages)

    const shownIn = (blocks: readonly StandInBlock[]): string[] =>
      blocks.flatMap(block => block.source === undefined ? [] : [block.source.data])
    // The program's cache marker stands on the last block of each request and moves on with the next one.
    const withoutMarker = ({ type, text, source }: StandInBlock): StandInBlock =>
      ({ type, ...text === undefined ? {} : { text }, ...source === undefined ? {} : { source } })
    const [first, stage, whole, next] = model.requests.map(one => one.shown.map(withoutMarker))
    expect(model.requests).toHaveLength(4)
    // The stage is the beginning of the message, block for block, and ends with a picture: the program added no line about one.
    expect(stage).toEqual(whole?.slice(0, (first?.length ?? 0) + 16))
    expect(stage?.at(-1)?.type).toBe('image')
    const pictures = shownIn(stage ?? [])
    expect(new Set(pictures).size).toBe(8)
    for (const blocks of [whole, next]) expect(shownIn(blocks ?? [])).toEqual(pictures)
    expect(answer.replayState).toMatchObject({ continuity: 'resumed', prefixUsage: [{ inputTokens: 1 }] })
  })

  it('answers a request over the whole conversation from its product session, which forgets it again', async () => {
    const { model, step } = await bench()
    const messages = [userTurn('start')]
    messages.push(answered((await step(messages)).answer))
    const summary = await step([...messages, userTurn('condense the conversation above')], 'compaction')
    messages.push(userTurn('go on'))
    await step(messages)

    const texts = model.requests.map(one => one.shown.map(block => block.text ?? '').join('\n'))
    expect(summary.answer.replayState).toMatchObject({ continuity: 'resumed' })
    expect(texts[1]).toContain('start')
    expect(texts[1]).toContain('condense the conversation above')
    expect(texts[2]).toContain('start')
    expect(texts[2]).not.toContain('condense the conversation above')
  })

  it('reports its model\'s window, and refuses a conversation at that limit instead of summarizing it on its own', async () => {
    const { model, step, window } = await bench({ promptTokens: 995_000 })
    expect(await window()).toBeUndefined()
    const messages = [userTurn('start')]
    messages.push(answered((await step(messages)).answer), userTurn('go on'))
    expect(await window()).toBe(1_000_000)
    const { answer } = await step(messages)

    expect(model.requests).toHaveLength(1)
    expect(answer.finish).toMatchObject({ kind: 'error', failure: { code: 'CONTEXT_WINDOW_EXCEEDED' } })
  })

  it.each([
    ['wider than 8000 pixels', () => png(9000, 50)],
    ['heavier than 5 MB as base64', () => png(1250, 1250, true)],
  ])('brings a stored picture %s within the limits of the model API, in every query that shows it', async (_label, draw) => {
    const { model, attachments, step } = await bench()
    const stored = await attachments.saveImage({ data: draw(), mediaType: 'image/png' })
    expect(Math.max(stored.width, stored.height) > 8000 || stored.bytes * 4 / 3 > 5_000_000).toBe(true)
    const messages: Message[] = [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'image', attachment: stored }] })]
    const first = await step(messages)
    messages.push(answered(first.answer), userTurn('go on'))
    await step(messages)

    expect(model.requests).toHaveLength(2)
    for (const { shown } of model.requests) {
      const sources = shown.flatMap(block => block.source === undefined ? [] : [block.source])
      expect(sources).toHaveLength(1)
      const source = sources[0]
      expect(source?.data.length).toBeLessThan(5_000_000)
      const { width, height } = await attachments.saveImage({
        data: Buffer.from(source?.data ?? '', 'base64'),
        mediaType: source?.media_type as ImageAttachmentRef['mediaType'],
      })
      // 2000 is the limit of a request with more than 20 pictures, so the number of later ones does not matter.
      expect(Math.max(width, height)).toBeLessThanOrEqual(2000)
    }
  })

  it('goes on without a picture that the model API refuses, in the step that sent it and in the next one', async () => {
    const { model, attachments, step } = await bench({ refusesPictures: true })
    const chart = await attachments.saveImage({ data: png(40, 30), mediaType: 'image/png' })
    const messages: Message[] = [createUserMessage({ source: { kind: 'user' }, content: [{ type: 'image', attachment: chart }] })]

    for (const turn of ['go on', 'and on']) {
      const { answer } = await step(messages)
      expect(answer.finish).toEqual({ kind: 'stop' })
      // The program's notice of the removal, then what the model answered without the picture.
      expect(answer.blocks()).toEqual([{ type: 'text', text: expect.stringMatching(/image .* was removed.*answer \d+$/s) as string }])
      expect(model.requests.at(-1)?.shown.map(block => block.type)).not.toContain('image')
      messages.push(answered(answer), userTurn(turn))
    }
  })
})
