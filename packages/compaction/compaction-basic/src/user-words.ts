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
 * Fit messages into a length: the first one, which sets the task, then the
 * others from the newest back. The message the length ends in keeps its
 * beginning and says how much of it is missing.
 * @param texts - messages, oldest first.
 * @param budget - Unicode code points to keep in all.
 * @returns the kept messages, oldest first, and the number of left-out ones.
 */
export function fitUserWords(texts: readonly string[], budget: number): UserWords {
  const newestFirst = [...texts.keys()].reverse()
  const kept = new Map<number, string>()
  let room = budget
  for (const index of [...newestFirst.slice(-1), ...newestFirst.slice(0, -1)]) {
    if (room <= 0) break
    // oxlint-disable-next-line typescript/no-non-null-assertion -- the index comes from the list's own keys.
    const points = Array.from(texts[index]!)
    const missing = points.length - room
    const whole = points.slice(0, room).join('')
    kept.set(index, missing <= 0
      ? whole
      : `${whole}\n[... ${missing} more characters of this message are left to the summary ...]`)
    room = -missing
  }
  return {
    texts: [...kept].sort(([left], [right]) => left - right).map(([, text]) => text),
    omitted: texts.length - kept.size,
  }
}

/**
 * Write the section of a checkpoint that holds the user's words.
 * @param words - the kept messages.
 * @returns the section, or an empty string when nothing is kept.
 */
export function frameUserWords(words: UserWords): string {
  if (words.texts.length === 0) return ''
  const left = words.omitted === 0 ? '' : ` ${words.omitted} more are left to the summary.`
  return [
    `The user's messages from that span follow word for word, oldest first; where the summary differs from them, they are right.${left}`,
    ...words.texts.map(text => `<${USER_MESSAGE_TAG}>\n${text}\n</${USER_MESSAGE_TAG}>`),
  ].join('\n\n')
}
