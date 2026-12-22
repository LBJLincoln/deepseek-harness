/**
 * The size a picture is shown at.
 *
 * The model API reads a picture in patches and takes only so many of them. The
 * installed program brings a larger picture within that limit on its own, and
 * then adds a line about it behind the whole message, in a query that is not
 * kept too. The stored beginning of a message with many pictures would end in
 * such lines instead of a picture, the message itself would not begin like it,
 * and the conversation would be written into the cache once for each of them
 * ([stages](./stages.ts)). The route therefore scales a picture itself, to the
 * size the program would choose, and says so in its own text.
 *
 * @module @deepseek-ai/dsh-llm-claude-code/picture-size
 */

import sharp from 'sharp'
import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'

/** Width and height of a picture in pixels. */
export type PictureSize = Pick<ImageAttachmentRef, 'width' | 'height'>

/** Longest side the model API takes in a request with more than 20 pictures, which any session can come to. */
const LONGEST_SIDE = 2000

/** Side of the squares the model reads a picture in; each one is a token. */
const PATCH_SIDE = 28

/** Patches of one picture the model reads at most. */
const MOST_PATCHES = 4784

/** Whether the model reads a picture of this size as it is. */
function isWithinLimits({ width, height }: PictureSize): boolean {
  return Math.max(width, height) <= LONGEST_SIDE
    && Math.ceil(width / PATCH_SIDE) * Math.ceil(height / PATCH_SIDE) <= MOST_PATCHES
}

/**
 * Resolve the size a picture is shown at: its own, or the largest one of the
 * same proportions that the model reads without scaling it.
 * @param size - the stored picture's width and height.
 * @returns the width and height the query sends.
 */
export function shownSize(size: PictureSize): PictureSize {
  const { width, height } = size
  const longer = Math.max(width, height)
  const byPatches = longer * Math.sqrt(MOST_PATCHES * PATCH_SIDE ** 2 / (width * height))
  let shown: PictureSize = { width, height }
  // The square root counts parts of a patch; a few steps down leave whole ones.
  for (let side = Math.floor(Math.min(LONGEST_SIDE, byPatches)); !isWithinLimits(shown); side -= 1) {
    const scaled = (length: number): number => Math.max(1, Math.round(length * side / longer))
    shown = { width: scaled(width), height: scaled(height) }
  }
  return shown
}

/**
 * State the size of a picture that is not shown at its own.
 * @param size - the stored picture's width and height.
 * @returns the line for the model, or `undefined` for a picture shown as it is.
 */
export function sizeNote(size: PictureSize): string | undefined {
  const shown = shownSize(size)
  if (shown.width === size.width && shown.height === size.height) return undefined
  const factor = Math.max(size.width, size.height) / Math.max(shown.width, shown.height)
  return `[The picture above has ${size.width}x${size.height} px and is shown at ${shown.width}x${shown.height}.`
    + ` Multiply its coordinates by ${factor.toFixed(2)} for the original.]`
}

/**
 * Bring a picture to the size it is shown at.
 * @param data - the stored bytes.
 * @param size - the stored picture's width and height.
 * @returns the same bytes for a picture shown as it is, or else the scaled picture in the same format.
 */
export async function scaledPicture(data: Uint8Array, size: PictureSize): Promise<Uint8Array> {
  const shown = shownSize(size)
  if (shown.width === size.width && shown.height === size.height) return data
  return sharp(data, { failOn: 'error', limitInputPixels: false })
    .resize(shown.width, shown.height, { fit: 'fill' })
    .keepMetadata()
    .toBuffer()
}
