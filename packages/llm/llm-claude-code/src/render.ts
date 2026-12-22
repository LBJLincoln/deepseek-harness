/**
 * Render one harness request into the product's prompt inputs: the harness
 * system prompt becomes the query's custom system prompt, and the conversation
 * becomes prompt text in log order, with each picture between the lines around
 * it. The request's tools are not rendered here — they reach the model as native
 * tools of the query's in-process MCP server.
 *
 * A request reaches the installation whole, as one prompt carrying every
 * message, or as a continuation carrying only the messages a resumed product
 * session does not yet hold. Both forms come from one rendering of the request
 * under one tag prefix, so the framing a continuation uses is the framing the
 * conversation already carries.
 *
 * Every output here is a pure function of the request the seam hands over, and
 * that request is itself derived from the session log, so a rendered query is
 * reconstructable from the log.
 *
 * @module @deepseek-ai/dsh-llm-claude-code/render
 */

import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment'
import { contentHasImage, LlmError } from '@deepseek-ai/dsh-llm'
import type { ContentBlock, GenerateOptions, Message } from '@deepseek-ai/dsh-llm'
import { sizeNote } from './picture-size.ts'
import type { ConversationRendering, PromptPart, RenderedPrompt } from './types.ts'

/** Tag prefix framing the rendered conversation when no content already uses it. */
export const TAG_BASE = 'dsh'

/** One rendering pass: the prompt plus every verbatim string it embedded. */
interface RenderPass {
  readonly prompt: RenderedPrompt
  readonly contents: readonly string[]
}

/** Collects verbatim strings so a later pass can detect tag-prefix collisions. */
class PromptWriter {
  /** Lines written since the last picture. */
  private lines: string[] = []
  /** Everything up to and including the last picture; empty while there is none. */
  private readonly parts: PromptPart[] = []
  readonly contents: string[] = []

  constructor(private readonly ns: string) {}

  /** Append one framing line the harness owns. */
  structure(line: string): void {
    this.lines.push(line)
  }

  /** Append one verbatim string and record it for collision detection. */
  content(text: string): void {
    this.contents.push(text)
    this.lines.push(text)
  }

  /** Append an opening tag with already-escaped attribute values. */
  open(tag: string, attributes: readonly (readonly [string, string])[] = []): void {
    const rendered = attributes.map(([key, value]) => ` ${key}="${value}"`).join('')
    this.lines.push(`<${this.ns}-${tag}${rendered}>`)
  }

  /** Append a closing tag. */
  close(tag: string): void {
    this.lines.push(`</${this.ns}-${tag}>`)
  }

  /**
   * Append one picture after the lines written so far, and a line behind it
   * when it is not shown at its own size. Two pictures in a row have no other
   * text between them.
   */
  picture(attachment: ImageAttachmentRef): void {
    if (this.lines.length > 0) this.parts.push({ type: 'text', text: this.text() })
    this.parts.push({ type: 'image', attachment })
    const note = sizeNote(attachment)
    this.lines = note === undefined ? [] : [note]
  }

  /** The rendered pass: every text newline-joined with a trailing newline. */
  finish(): RenderPass {
    const last = this.text()
    return {
      prompt: this.parts.length === 0 ? last : [...this.parts, { type: 'text', text: last }],
      contents: this.contents,
    }
  }

  /** The lines since the last picture. */
  private text(): string {
    return `${this.lines.join('\n')}\n`
  }
}

/** Join every text block of a message or nested tool result. */
function flattenText(blocks: readonly ContentBlock[]): string {
  return blocks.filter(block => block.type === 'text').map(block => block.text).join('')
}

/**
 * Neutralize the two characters that would end an attribute value or its tag.
 * Ids and tool names are harness-minted, so this only guards against a
 * hand-built request carrying an unexpected value.
 */
function attributeValue(raw: string): string {
  return raw.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
}

/** Whether an element has text or a picture to show. */
function hasContent(blocks: readonly ContentBlock[]): boolean {
  return contentHasImage(blocks) || flattenText(blocks).length > 0
}

/**
 * Write the text and the pictures of one element in their order. Text no
 * picture interrupts is one verbatim string, which is empty for an element
 * with neither text nor picture.
 */
function writeContent(writer: PromptWriter, blocks: readonly ContentBlock[]): void {
  let from = 0
  blocks.forEach((block, index) => {
    // The text of a result inside another result is not rendered, so a picture
    // there has no place to stand and is refused rather than left out.
    if (block.type === 'tool-result' && contentHasImage(block.content)) {
      throw new LlmError(
        'llm-claude-code: a picture in a tool result that is nested in another one cannot be rendered',
        'UNSUPPORTED_CONTENT',
      )
    }
    if (block.type !== 'image') return
    const text = flattenText(blocks.slice(from, index))
    if (text.length > 0) writer.content(text)
    writer.picture(block.attachment)
    from = index + 1
  })
  const text = flattenText(blocks.slice(from))
  if (text.length > 0 || from === 0) writer.content(text)
}

/** Write one assistant message: its visible content, then each tool call it requested. */
function writeAssistant(writer: PromptWriter, message: Message): void {
  writer.open('assistant')
  if (hasContent(message.content)) writeContent(writer, message.content)
  for (const block of message.content) {
    if (block.type !== 'tool-call') continue
    writer.open('tool-call', [['id', attributeValue(block.id)], ['name', attributeValue(block.name)]])
    writer.content(block.arguments)
    writer.close('tool-call')
  }
  writer.close('assistant')
}

/**
 * Write one user-role message. The harness carries each tool result in its own
 * user message, so a message with content and no results is an ordinary user turn.
 */
function writeUser(writer: PromptWriter, message: Message): void {
  const own = message.content.filter(block => block.type !== 'tool-result')
  const results = message.content.filter(block => block.type === 'tool-result')
  if (hasContent(own) || results.length === 0) {
    writer.open('user')
    writeContent(writer, own)
    writer.close('user')
  }
  for (const result of results) {
    writer.open('tool-result', [
      ['id', attributeValue(result.toolCallId)],
      ['status', result.isError === true ? 'error' : 'ok'],
    ])
    writeContent(writer, result.content)
    writer.close('tool-result')
  }
}

/** Write the framed elements of one slice of the conversation, in log order. */
function writeMessages(writer: PromptWriter, messages: readonly Message[]): void {
  for (const message of messages) {
    switch (message.role) {
      case 'system':
        writer.open('system')
        writeContent(writer, message.content)
        writer.close('system')
        break
      case 'assistant':
        writeAssistant(writer, message)
        break
      case 'user':
        writeUser(writer, message)
        break
    }
  }
}

/** Render one slice of the conversation as framed elements and nothing else. */
function elementPass(messages: readonly Message[], ns: string): RenderPass {
  const writer = new PromptWriter(ns)
  writeMessages(writer, messages)
  return writer.finish()
}

/** Render the whole prompt under one tag prefix. */
function renderPass(options: GenerateOptions, ns: string): RenderPass {
  const writer = new PromptWriter(ns)
  writer.structure(
    `Answer the last turn of the conversation below. Elements tagged \`<${ns}-…>\` are the harness's`
    + ' framing; everything between them is the conversation.',
  )
  writer.open('conversation')
  writeMessages(writer, options.messages)
  writer.close('conversation')
  return writer.finish()
}

/**
 * Choose the smallest tag prefix no rendered content already uses, so a
 * message that itself contains the framing cannot be read as framing.
 * @param contents - every verbatim string the first pass embedded.
 * @returns the base prefix, or the first numbered variant free of collisions.
 */
export function tagNamespace(contents: readonly string[]): string {
  let ns = TAG_BASE
  for (
    let suffix = 2;
    contents.some(text => text.includes(`<${ns}`) || text.includes(`</${ns}`));
    suffix += 1
  ) {
    ns = `${TAG_BASE}${suffix}`
  }
  return ns
}

/**
 * Render one harness request under a single tag prefix, in every form the
 * route may send or hash it in.
 *
 * The prefix is chosen from the whole request, so a continuation frames its
 * messages exactly as the conversation already in the product session frames
 * its own. Content that introduces a collision therefore moves the prefix for
 * the whole request, which the continuity digest sees as a changed prefix and
 * answers with a fresh query.
 * @param options - the fully assembled harness request.
 * @returns the system prompt, the chosen prefix, and the whole/prefix/continuation renderings.
 * @throws {LlmError} `UNSUPPORTED_CONTENT` for a picture in a tool result nested in another tool result.
 */
export function renderConversation(options: GenerateOptions): ConversationRendering {
  const first = renderPass(options, TAG_BASE)
  const namespace = tagNamespace(first.contents)
  return {
    // An absent harness system prompt still replaces the product's preset: the
    // harness owns every standing instruction this route's model reads.
    systemPrompt: options.system ?? '',
    namespace,
    whole: namespace === TAG_BASE ? first.prompt : renderPass(options, namespace).prompt,
    prefix: (count: number): RenderedPrompt => elementPass(options.messages.slice(0, count), namespace).prompt,
    continuation: (from: number): RenderedPrompt => elementPass(options.messages.slice(from), namespace).prompt,
  }
}
