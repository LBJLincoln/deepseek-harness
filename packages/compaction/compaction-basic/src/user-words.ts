/**
 * The user's own messages a checkpoint keeps word for word beside its summary.
 *
 * A summary restates a task in the model's words, and each later summary
 * restates the one before. The text an agent was told to work from therefore
 * goes on verbatim, up to a configured length.
 *
 * @module @deepseek-ai/dsh-compaction-basic/user-words
 */

import { isCompactCheckpointSource } from '@deepseek-ai/dsh-compaction'
import type { Session } from '@deepseek-ai/dsh-session'

/** What the replaced user messages say, oldest first, and how many are left to the summary alone. */
export interface UserWords {
  readonly texts: readonly string[]
  readonly omitted: number
}

/** Tag around each message in the checkpoint. */
const USER_MESSAGE_TAG = 'user-message'

/** One message as the checkpoint holds it. */
function framed(text: string): string {
  return `<${USER_MESSAGE_TAG}>\n${text}\n</${USER_MESSAGE_TAG}>`
}

/** Characters each message takes beside its text: its tags and the blank line before them. */
const FRAME_CHARS = framed('').length + 2

/** What ends a message that does not fit whole. */
function restNote(missing: number): string {
  return `\n[... ${missing} more characters of this message are left to the summary ...]`
}

/**
 * Collect the texts of the user's messages behind a span, oldest first. A
 * checkpoint in the span stands for the messages it replaced, which its cited
 * events name, so a message survives any number of compactions.
 * @param session - session whose log holds the messages.
 * @param seqs - event seqs in surface order.
 * @returns the text of every message of the user among them; pictures are left out.
 */
export function replacedUserTexts(session: Session, seqs: readonly number[]): string[] {
  return seqs.flatMap((seq) => {
    const event = session.events[seq]
    if (event?.type !== 'user/message') return []
    if (isCompactCheckpointSource(event.data.source)) return replacedUserTexts(session, event.sourceEventSeqs ?? [])
    if (event.data.source.kind !== 'user') return []
    const text = event.data.content.filter(block => block.type === 'text').map(block => block.text).join('')
    return text.length > 0 ? [text] : []
  })
}

/**
 * Fit messages, each with its tags, into a length. The first one, which sets
 * the task, and the later ones, which change it, have half of the length each,
 * and what one side does not need goes to the other; the later ones take their
 * share from the newest back. A message that is cut keeps its beginning and
 * says how much is missing.
 * @param texts - messages, oldest first.
 * @param budget - Unicode code points to keep in all.
 * @returns the kept messages, oldest first, and the number of left-out ones.
 */
export function fitUserWords(texts: readonly string[], budget: number): UserWords {
  const [first, ...later] = texts.map(text => Array.from(text))
  if (first === undefined) return { texts: [], omitted: 0 }
  const wanted = later.reduce((total, one) => total + one.length + FRAME_CHARS, 0)
  const firstRoom = Math.max(budget - wanted, Math.ceil(budget / 2))
  let room = budget - Math.min(first.length + FRAME_CHARS, firstRoom)
  const newestFirst: string[] = []
  for (const one of later.reverse()) {
    newestFirst.push(...fitting(one, room))
    room -= one.length + FRAME_CHARS
  }
  const kept = [...fitting(first, firstRoom), ...newestFirst.reverse()]
  return { texts: kept, omitted: texts.length - kept.length }
}

/** As much of one message, given as code points, as a length holds with its tags; nothing where not one of them fits. */
function fitting(points: readonly string[], room: number): string[] {
  const free = room - FRAME_CHARS
  if (points.length <= free) return [points.join('')]
  const shown = free - restNote(points.length).length
  return shown > 0 ? [points.slice(0, shown).join('') + restNote(points.length - shown)] : []
}

/**
 * Write the section of a checkpoint that holds the user's words.
 * @param words - the kept messages.
 * @returns the section, or an empty string when nothing is kept.
 */
export function frameUserWords(words: UserWords): string {
  if (words.texts.length === 0) return ''
  const left = words.omitted === 0 ? '' : ` ${words.omitted} more are left out here; the summary alone speaks for them.`
  return [
    `The user's messages from that span follow word for word, oldest first; where the summary differs from them, they are right.${left}`,
    ...words.texts.map(framed),
  ].join('\n\n')
}
