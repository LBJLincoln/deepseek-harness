/**
 * How a message with many pictures keeps the conversation before it in the
 * service's cache.
 *
 * The service stores a request up to the marker the installation sets on its
 * last content block. It looks the stored part up from the marker of the next
 * request backwards, over a limited number of blocks. A picture takes two
 * blocks of the route's message, itself and the text behind it, and one more
 * for the line the installation adds about it, so a step with five pictures can
 * already put the stored part out of reach; everything is then written again.
 *
 * Such a message is stored in stages: its beginning is sent first, in queries
 * that leave no trace in the product session, each within reach of the one
 * before.
 *
 * @module @deepseek-ai/dsh-llm-claude-code/stages
 */

import type { SDKAssistantMessage } from '@anthropic-ai/claude-agent-sdk'

/**
 * Content blocks after a stored part within which the service finds it again.
 * The model API documents 20 positions, the marker's own one included, so the
 * twentieth new block is one too many. Measured on the service on 2026-12-22,
 * up to 22 new blocks were found in every request and 30 in 2 of 10; the route
 * relies on the documented number.
 */
export const LOOKBACK_BLOCKS = 19

/**
 * Count the blocks a kept answer puts between two messages of the route. A run
 * of tool calls counts as one, and so do all their results together, which the
 * product adds as soon as the answer is over.
 * @param messages - every assistant message a query published, the ones a declined response left behind included.
 * @returns the blocks between the message the query sent and the next one.
 */
export function answerBlocks(messages: readonly SDKAssistantMessage[]): number {
  const types = messages.flatMap(message => message.message.content.map(block => block.type))
  const runs = types.filter((type, index) => type !== 'tool_use' || types[index - 1] !== 'tool_use')
  return runs.length + (types.includes('tool_use') ? 1 : 0)
}

/**
 * Decide where a message must be cut so that every part is stored within reach
 * of the one before. A part ends behind a picture: the last text block is not
 * the same in a query that is not kept, because the installation joins its own
 * lines to it.
 * @param content - the blocks of the message, in order.
 * @param before - blocks between the stored part and the message.
 * @param after - lines the installation adds behind the message.
 * @returns the number of leading blocks of each part to store first, ascending; empty for a message within reach.
 *   The text and the lines behind more than 18 pictures are beyond reach whatever is stored first.
 */
export function prefixStages(content: readonly { readonly type: string }[], before: number, after: number): number[] {
  const ends = content.flatMap((block, index) => block.type === 'image' ? [index + 1] : [])
  const stages: number[] = []
  let reach = LOOKBACK_BLOCKS - before
  while (content.length + after > reach) {
    const end = ends.findLast(candidate => candidate <= reach)
    if (end === undefined || end === stages.at(-1)) break
    stages.push(end)
    reach = end + LOOKBACK_BLOCKS
  }
  return stages
}
