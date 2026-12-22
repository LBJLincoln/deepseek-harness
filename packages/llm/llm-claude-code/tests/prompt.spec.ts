/**
 * What one query sends: the string itself for a prompt without pictures, and
 * one user message of text and base64 picture blocks for a prompt with some.
 */

import { describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'
import type { SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { promptContent, queryPrompt } from '../src/prompt.ts'
import type { QueryPrompt } from '../src/prompt.ts'
import type { RenderedPrompt } from '../src/types.ts'
import { picture, pictureStore } from './fixture.ts'

const chart = picture('chart')
const photo = picture('photo')

/** Every message a prompt hands to the SDK. */
async function messages(prompt: QueryPrompt): Promise<SDKUserMessage[]> {
  if (typeof prompt === 'string') throw new Error('expected a stream of messages')
  const seen: SDKUserMessage[] = []
  for await (const message of prompt) seen.push(message)
  return seen
}

/** The base64 block of one picture. */
function block(data: Uint8Array, mediaType = 'image/png'): unknown {
  return { type: 'image', source: { type: 'base64', media_type: mediaType, data: Buffer.from(data).toString('base64') } }
}

const SHOWN: RenderedPrompt = [
  { type: 'text', text: '<dsh-user>\nlook\n' },
  { type: 'image', attachment: chart.ref },
  { type: 'text', text: '</dsh-user>\n' },
]

describe('promptContent', () => {
  it('hands a prompt without pictures on as the same string and asks no store', async () => {
    const { store, reads } = pictureStore()
    const text = '<dsh-user>\nhi\n</dsh-user>\n'
    expect(await promptContent(text, store)).toBe(text)
    expect(await promptContent(text, undefined)).toBe(text)
    expect(queryPrompt(text)).toBe(text)
    expect(reads).toEqual([])
  })

  it('sends one user message with the text and the stored bytes of each picture in order', async () => {
    const jpeg = { ...photo, ref: { ...photo.ref, mediaType: 'image/jpeg' as const } }
    const { store, reads } = pictureStore(chart, jpeg)
    const sent = await messages(queryPrompt(await promptContent([...SHOWN, { type: 'image', attachment: jpeg.ref }], store)))

    expect(sent).toEqual([{
      type: 'user',
      session_id: '',
      parent_tool_use_id: null,
      message: {
        role: 'user',
        content: [
          { type: 'text', text: '<dsh-user>\nlook\n' },
          block(chart.data),
          { type: 'text', text: '</dsh-user>\n' },
          block(photo.data, 'image/jpeg'),
        ],
      },
    }])
    expect(reads).toEqual([chart.ref.attachmentId, jpeg.ref.attachmentId])
  })

  it('sends a picture the model would not read at its own size scaled, and reports one that cannot be', async () => {
    const data = await sharp({ create: { width: 3000, height: 150, channels: 3, background: 'red' } }).png().toBuffer()
    const wide = { ref: { ...chart.ref, width: 3000, height: 150 }, data }
    const [sent] = await promptContent([{ type: 'image', attachment: wide.ref }], pictureStore(wide).store)
    const { source } = sent as { source: { data: string; media_type: string } }
    expect(source.media_type).toBe('image/png')
    expect(await sharp(Buffer.from(source.data, 'base64')).metadata()).toMatchObject({ width: 2000, height: 100 })

    const broken = pictureStore({ ...wide, data: Buffer.from('no picture') }).store
    await expect(promptContent([{ type: 'image', attachment: wide.ref }], broken)).rejects.toMatchObject({
      code: 'ATTACHMENT_READ_FAILED',
      message: expect.stringContaining('picture chart.png of the conversation cannot be read') as string,
    })
  })

  it('refuses pictures in a composition without an attachment store', async () => {
    await expect(promptContent(SHOWN, undefined)).rejects.toMatchObject({ code: 'UNSUPPORTED_CONTENT' })
  })

  it('reports a missing picture by its name, or its id when it has none, with the store\'s code', async () => {
    const { store } = pictureStore()
    await expect(promptContent(SHOWN, store)).rejects.toMatchObject({
      code: 'ATTACHMENT_NOT_FOUND',
      message: 'llm-claude-code: picture chart.png of the conversation cannot be read: Attachment object is missing.',
    })
    const { name: _name, ...nameless } = chart.ref
    await expect(promptContent([{ type: 'image', attachment: nameless }], store)).rejects.toMatchObject({
      message: expect.stringContaining(`picture ${chart.ref.attachmentId} of`) as string,
    })
  })

  it.each([
    ['a code of another system', Object.assign(new Error('EIO: i/o error'), { code: 'EIO' })],
    ['no code', new Error('gone')],
  ])('codes a failed read that carries %s as a read failure', async (_label, failure) => {
    const store = { readImage: () => Promise.reject(failure) }
    await expect(promptContent(SHOWN, store)).rejects.toMatchObject({ code: 'ATTACHMENT_READ_FAILED', cause: failure })
  })

  it('hands the caller\'s cancellation to the store and reports it as an abort', async () => {
    const controller = new AbortController()
    const readImage = vi.fn((_ref: unknown, signal?: AbortSignal) => {
      controller.abort(new Error('stopped'))
      return Promise.reject(signal?.reason as Error)
    })
    await expect(promptContent(SHOWN, { readImage }, controller.signal)).rejects.toMatchObject({ code: 'ABORTED' })
    expect(readImage).toHaveBeenCalledWith(chart.ref, controller.signal)
  })
})
