/**
 * Turn a rendered prompt into the input of one query. A prompt without
 * pictures stays the string the rendering made. One with pictures becomes a
 * single user message whose content holds the text and the pictures in their
 * order, each picture as the base64 block the model API reads, at the size it
 * is shown at.
 *
 * Only the pictures the query sends are read from the store: a resumed product
 * session already holds the earlier ones.
 *
 * @module @deepseek-ai/dsh-llm-claude-code/prompt
 */

import type { query, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import type { AttachmentStore, ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import { LlmError } from '@deepseek-ai/dsh-llm'
import { scaledPicture } from './picture-size.ts'
import type { RenderedPrompt } from './types.ts'

/** Prompt input of the Agent SDK's `query`. */
export type QueryPrompt = Parameters<typeof query>[0]['prompt']

/** What the route needs of the attachment service: the bytes behind a reference. */
export type PictureStore = Pick<AttachmentStore, 'readImage'>

/** Code for a stored picture that could not be read, when the store gave no `ATTACHMENT_*` code. */
export const PICTURE_READ_CODE = 'ATTACHMENT_READ_FAILED'

/** One content block of the user message a query sends. */
export type UserBlock = Exclude<SDKUserMessage['message']['content'], string>[number]

/** What a rendered prompt sends: its text, or the blocks of one user message when it holds pictures. */
export type PromptContent = string | readonly UserBlock[]

/** Read one picture, or fail the request with a code. */
async function readPicture(
  attachment: ImageAttachmentRef,
  store: PictureStore,
  signal: AbortSignal | undefined,
): Promise<UserBlock> {
  try {
    const data = await scaledPicture((await store.readImage(attachment, signal)).data, attachment)
    return {
      type: 'image',
      source: {
        type: 'base64',
        media_type: attachment.mediaType,
        data: Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64'),
      },
    }
  } catch (error: unknown) {
    if (signal?.aborted === true) {
      throw new LlmError('llm-claude-code: the query was aborted by the caller', 'ABORTED', { cause: error })
    }
    // Attachment stores report through `code`, not through a shared class.
    const { code, message } = error as { readonly code?: unknown; readonly message?: unknown }
    throw new LlmError(
      `llm-claude-code: picture ${attachment.name ?? String(attachment.attachmentId)} of the conversation`
      + ` cannot be read: ${String(message)}`,
      typeof code === 'string' && code.startsWith('ATTACHMENT_') ? code : PICTURE_READ_CODE,
      { cause: error },
    )
  }
}

/**
 * Read the pictures of a rendered prompt into the content one query sends.
 * @param prompt - the rendered prompt.
 * @param store - the durable store that holds the conversation's pictures, when the composition mounts one.
 * @param signal - the caller's cancellation, which also stops the reads.
 * @returns the string itself for a prompt without pictures, or else the blocks of one user message.
 * @throws {LlmError} `UNSUPPORTED_CONTENT` for a prompt with pictures and no store, the store's
 *   `ATTACHMENT_*` code (`ATTACHMENT_NOT_FOUND` for a missing object) for a picture it cannot
 *   read, and `ABORTED` for a caller that stopped the request meanwhile.
 */
export async function promptContent(
  prompt: RenderedPrompt,
  store: PictureStore | undefined,
  signal?: AbortSignal,
): Promise<PromptContent> {
  if (typeof prompt === 'string') return prompt
  if (store === undefined) {
    throw new LlmError(
      'llm-claude-code: image input requires the durable attachment service',
      'UNSUPPORTED_CONTENT',
    )
  }
  const content: UserBlock[] = []
  for (const part of prompt) {
    content.push(part.type === 'text' ? { type: 'text', text: part.text } : await readPicture(part.attachment, store, signal))
  }
  return content
}

/**
 * Hand content to the SDK in the form its `query` takes.
 * @param content - what the query sends.
 * @returns the string itself, or a stream of one user message with the blocks.
 */
export function queryPrompt(content: PromptContent): QueryPrompt {
  if (typeof content === 'string') return content
  const message: SDKUserMessage = {
    type: 'user',
    session_id: '',
    message: { role: 'user', content: [...content] },
    parent_tool_use_id: null,
  }
  return (async function* () { yield await Promise.resolve(message) })()
}
