/**
 * The size a picture is shown at: which ones are scaled and to what, what the
 * model is told about it, and the bytes that are sent.
 */

import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { scaledPicture, shownSize, sizeNote } from '../src/picture-size.ts'

/** An encoded picture of one color. */
function drawn(width: number, height: number, format: 'png' | 'jpeg' | 'webp' | 'gif' = 'png'): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: '#336699' } }).toFormat(format).toBuffer()
}

/** Tokens of a picture: the squares of 28 pixels it is read in. */
const patches = (width: number, height: number): number => Math.ceil(width / 28) * Math.ceil(height / 28)

describe('shownSize', () => {
  it.each([
    [1280, 800], [2000, 1200], [1932, 1932], [1, 1], [2000, 1],
  ])('leaves %i x %i as it is', (width, height) => {
    expect(shownSize({ width, height })).toEqual({ width, height })
    expect(sizeNote({ width, height })).toBeUndefined()
  })

  // Each of these is the size the installed program 2.1.354 chose for the same picture.
  it.each([
    [1280, 6400, 400, 2000],
    [2560, 1600, 2000, 1250],
    [3000, 3000, 1932, 1932],
    [2000, 1900, 1975, 1876],
    [2000, 1850, 1998, 1848],
    [2001, 800, 2000, 800],
    [1960, 1932, 1932, 1904],
  ])('shows %i x %i at %i x %i', (width, height, shownWidth, shownHeight) => {
    expect(shownSize({ width, height })).toEqual({ width: shownWidth, height: shownHeight })
  })

  it('stays within both limits and keeps the proportions, down to one pixel', () => {
    for (let width = 1; width <= 9_000; width += 461) {
      for (let height = 1; height <= 9_000; height += 397) {
        const shown = shownSize({ width, height })
        expect(Math.max(shown.width, shown.height)).toBeLessThanOrEqual(2000)
        expect(patches(shown.width, shown.height)).toBeLessThanOrEqual(4784)
        const scale = Math.max(shown.width, shown.height) / Math.max(width, height)
        expect(Math.abs(shown.width - width * scale)).toBeLessThanOrEqual(1)
        expect(Math.abs(shown.height - height * scale)).toBeLessThanOrEqual(1)
      }
    }
    expect(shownSize({ width: 40_000, height: 3 })).toEqual({ width: 2000, height: 1 })
  })
})

describe('sizeNote', () => {
  it('states both sizes and the factor between them', () => {
    expect(sizeNote({ width: 1280, height: 6400 }))
      .toBe('[The picture above has 1280x6400 px and is shown at 400x2000. Multiply its coordinates by 3.20 for the original.]')
  })
})

describe('scaledPicture', () => {
  it('hands the stored bytes of a picture on that is shown at its own size', async () => {
    const data = Buffer.from('not looked at')
    expect(await scaledPicture(data, { width: 100, height: 100 })).toBe(data)
  })

  it.each(['png', 'jpeg', 'webp', 'gif'] as const)('scales a %s picture in its own format, to the same bytes every time', async (format) => {
    const data = await drawn(2100, 420, format)
    const scaled = await scaledPicture(data, { width: 2100, height: 420 })
    expect(await sharp(scaled).metadata()).toMatchObject({ format, width: 2000, height: 400 })
    expect(Buffer.from(await scaledPicture(data, { width: 2100, height: 420 })).equals(scaled)).toBe(true)
  })

  it('keeps what a photo says about how it is held', async () => {
    const data = await sharp(await drawn(2100, 420, 'jpeg')).withMetadata({ orientation: 6 }).toBuffer()
    const scaled = await scaledPicture(data, { width: 2100, height: 420 })
    expect(await sharp(scaled).metadata()).toMatchObject({ width: 2000, height: 400, orientation: 6 })
  })

  it('fails for bytes that are no picture', async () => {
    await expect(scaledPicture(Buffer.from('no picture'), { width: 2100, height: 420 })).rejects.toThrow(/unsupported image format/)
  })
})
