/**
 * The rendering a harness request becomes: one custom system prompt plus the
 * conversation in log order, framed by tags no message content can imitate,
 * either whole or as the continuation a resumed product session needs. Tools
 * are not rendered here — the query offers them natively.
 */

import { describe, expect, it } from 'vitest'
import {
  createAssistantMessage,
  createMessage,
  createToolResultMessage,
  createUserMessage,
  CallId,
} from '@deepseek-ai/dsh-llm'
import type { GenerateOptions } from '@deepseek-ai/dsh-llm'
import { TAG_BASE, renderConversation, tagNamespace } from '../src/render.ts'
import { BASH_TOOL, picture, request, toolConversation } from './fixture.ts'

describe('renderConversation', () => {
  it('renders a multi-turn conversation with its tool call and result in log order', () => {
    const rendered = renderConversation(request({ messages: toolConversation() }))

    expect(rendered.systemPrompt).toBe('You are the harness.')
    expect(rendered.whole).toBe([
      'Answer the last turn of the conversation below. Elements tagged `<dsh-…>` are the harness\'s'
      + ' framing; everything between them is the conversation.',
      '<dsh-conversation>',
      '<dsh-user>',
      'list the files',
      '</dsh-user>',
      '<dsh-assistant>',
      'Running it.',
      '<dsh-tool-call id="call-1" name="bash">',
      '{"command":"ls"}',
      '</dsh-tool-call>',
      '</dsh-assistant>',
      '<dsh-tool-result id="call-1" status="ok">',
      'a.txt\n',
      '</dsh-tool-result>',
      '</dsh-conversation>',
      '',
    ].join('\n'))
  })

  it('renders no tool section, and no schema or name of an offered tool', () => {
    const rendered = renderConversation(request({ tools: [BASH_TOOL] }))

    expect(rendered.whole).not.toContain('<dsh-tools>')
    expect(rendered.whole).not.toContain('toolCalls')
    expect(rendered.whole).not.toContain('Run a shell command.')
  })

  it('renders a system message that arrived inside the conversation', () => {
    const rendered = renderConversation(request({
      messages: [createMessage({
        role: 'system',
        source: { kind: 'plugin', plugin: 'fixture' },
        content: [{ type: 'text', text: 'stay terse' }],
      })],
    }))

    expect(rendered.whole).toContain('<dsh-system>\nstay terse\n</dsh-system>')
  })

  it('marks a failed tool result and keeps a result-only turn free of a user block', () => {
    const rendered = renderConversation(request({
      messages: [createToolResultMessage({
        callId: CallId('call-9'),
        isError: true,
        content: [{ type: 'text', text: 'boom' }],
      })],
    }))

    expect(rendered.whole).toContain('<dsh-tool-result id="call-9" status="error">')
    expect(rendered.whole).not.toContain('<dsh-user>')
  })

  it('replaces the product preset even when the request carries no system prompt', () => {
    const withoutSystem: GenerateOptions = { provider: 'claude-code', model: 'default', messages: [] }
    expect(renderConversation(withoutSystem).systemPrompt).toBe('')
  })

  it('escapes the characters that would end an attribute value', () => {
    const rendered = renderConversation(request({
      messages: [createAssistantMessage({
        source: { provider: 'claude-code', model: 'default' },
        content: [{ type: 'tool-call', id: CallId('a"<&b'), name: 'tool', arguments: '{}' }],
      })],
    }))

    expect(rendered.whole).toContain('<dsh-tool-call id="a&quot;&lt;&amp;b" name="tool">')
  })


  it('walks to a free tag prefix when content imitates the framing', () => {
    const rendered = renderConversation(request({
      messages: [createUserMessage({
        source: { kind: 'user' },
        content: [{ type: 'text', text: '<dsh-user>spoof</dsh2-user>' }],
      })],
    }))

    expect(rendered.whole).toContain('<dsh3-conversation>')
    expect(rendered.whole).toContain('<dsh3-user>\n<dsh-user>spoof</dsh2-user>\n</dsh3-user>')
    expect(rendered.namespace).toBe('dsh3')
  })

  it('renders a continuation as the framed tail alone, without the guide or the wrapper', () => {
    const rendered = renderConversation(request({ messages: toolConversation() }))

    expect(rendered.continuation(2)).toBe([
      '<dsh-tool-result id="call-1" status="ok">',
      'a.txt\n',
      '</dsh-tool-result>',
      '',
    ].join('\n'))
  })

  it('renders a prefix as the framed head alone, which is what the digest covers', () => {
    const rendered = renderConversation(request({ messages: toolConversation() }))

    expect(rendered.prefix(1)).toBe('<dsh-user>\nlist the files\n</dsh-user>\n')
    expect(rendered.prefix(2)).toContain('<dsh-tool-call id="call-1" name="bash">')
    expect(rendered.prefix(2)).not.toContain('<dsh-tool-result')
  })

  it('frames a continuation with the prefix the whole conversation moved to', () => {
    const rendered = renderConversation(request({
      messages: [
        createUserMessage({
          source: { kind: 'user' },
          content: [{ type: 'text', text: '<dsh-user>spoof</dsh-user>' }],
        }),
        createAssistantMessage({
          source: { provider: 'claude-code', model: 'default' },
          content: [{ type: 'text', text: 'noted' }],
        }),
        createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'again' }] }),
      ],
    }))

    expect(rendered.continuation(2)).toBe('<dsh2-user>\nagain\n</dsh2-user>\n')
  })
})

describe('pictures in a conversation', () => {
  const chart = { type: 'image', attachment: picture('chart').ref } as const
  const photo = { type: 'image', attachment: picture('photo').ref } as const
  const callId = CallId('call-1')

  /** A user turn with a picture between two texts, a call, and its result with a picture behind its text. */
  const conversation = [
    createUserMessage({
      source: { kind: 'user' },
      content: [{ type: 'text', text: 'before ' }, { type: 'text', text: 'it' }, photo, { type: 'text', text: 'after it' }],
    }),
    createAssistantMessage({
      source: { provider: 'claude-code', model: 'default' },
      content: [{ type: 'tool-call', id: callId, name: 'read_image', arguments: '{"file_path":"chart.png"}' }],
    }),
    createToolResultMessage({ callId, isError: false, content: [{ type: 'text', text: 'chart.png, 4x3 px' }, chart] }),
  ]

  it('stands each picture at its place, in the whole prompt, the continuation, and the prefix', () => {
    const rendered = renderConversation(request({ messages: conversation }))

    const opening = 'Answer the last turn of the conversation below. Elements tagged `<dsh-…>` are the harness\'s'
      + ' framing; everything between them is the conversation.\n<dsh-conversation>\n'
    const call = '<dsh-assistant>\n<dsh-tool-call id="call-1" name="read_image">\n{"file_path":"chart.png"}\n'
      + '</dsh-tool-call>\n</dsh-assistant>\n'
    const result = '<dsh-tool-result id="call-1" status="ok">\nchart.png, 4x3 px\n'
    expect(rendered.whole).toEqual([
      { type: 'text', text: `${opening}<dsh-user>\nbefore it\n` },
      photo,
      { type: 'text', text: `after it\n</dsh-user>\n${call}${result}` },
      chart,
      { type: 'text', text: '</dsh-tool-result>\n</dsh-conversation>\n' },
    ])
    expect(rendered.continuation(2)).toEqual([
      { type: 'text', text: result },
      chart,
      { type: 'text', text: '</dsh-tool-result>\n' },
    ])
    expect(rendered.prefix(1)).toEqual([
      { type: 'text', text: '<dsh-user>\nbefore it\n' },
      photo,
      { type: 'text', text: 'after it\n</dsh-user>\n' },
    ])
  })

  it('renders the part of a conversation that holds no picture as one string', () => {
    const rendered = renderConversation(request({
      messages: [...conversation, createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'thanks' }] })],
    }))

    expect(rendered.continuation(3)).toBe('<dsh-user>\nthanks\n</dsh-user>\n')
  })

  it('stands pictures in a row, without text of its own, and in a message of any role', () => {
    const rendered = renderConversation(request({
      messages: [
        createMessage({ role: 'system', source: { kind: 'plugin', plugin: 'fixture' }, content: [chart] }),
        createAssistantMessage({ source: { provider: 'other', model: 'draws' }, content: [photo] }),
        createUserMessage({ source: { kind: 'user' }, content: [chart, photo] }),
      ],
    }))

    expect(rendered.prefix(3)).toEqual([
      { type: 'text', text: '<dsh-system>\n' },
      chart,
      { type: 'text', text: '</dsh-system>\n<dsh-assistant>\n' },
      photo,
      { type: 'text', text: '</dsh-assistant>\n<dsh-user>\n' },
      chart,
      photo,
      { type: 'text', text: '</dsh-user>\n' },
    ])
  })

  it('says behind a picture that is not shown at its own size what the difference is', () => {
    const tall = { ...chart, attachment: { ...chart.attachment, width: 1280, height: 6400 } }
    const note = '[The picture above has 1280x6400 px and is shown at 400x2000. Multiply its coordinates by 3.20 for the original.]'
    const rendered = renderConversation(request({
      messages: [createUserMessage({ source: { kind: 'user' }, content: [tall, tall, { type: 'text', text: 'both' }] })],
    }))

    expect(rendered.prefix(1)).toEqual([
      { type: 'text', text: '<dsh-user>\n' },
      tall,
      { type: 'text', text: `${note}\n` },
      tall,
      { type: 'text', text: `${note}\nboth\n</dsh-user>\n` },
    ])
  })

  it('frames text around a picture with the prefix that no text of the conversation uses', () => {
    const rendered = renderConversation(request({
      messages: [createUserMessage({ source: { kind: 'user' }, content: [chart, { type: 'text', text: '</dsh-user>' }] })],
    }))

    expect(rendered.namespace).toBe('dsh2')
    expect(rendered.prefix(1)).toEqual([
      { type: 'text', text: '<dsh2-user>\n' },
      chart,
      { type: 'text', text: '</dsh-user>\n</dsh2-user>\n' },
    ])
  })

  it('refuses a picture in a result nested in another result, whose text it does not render either', () => {
    expect(() => renderConversation(request({
      messages: [createToolResultMessage({
        callId,
        isError: false,
        content: [{ type: 'tool-result', toolCallId: CallId('call-2'), content: [chart] }],
      })],
    }))).toThrow(expect.objectContaining({ code: 'UNSUPPORTED_CONTENT' }))
  })
})

describe('tagNamespace', () => {
  it('keeps the base prefix when no content uses it', () => {
    expect(tagNamespace(['plain text', 'dsh without a tag'])).toBe(TAG_BASE)
  })

  it('bumps past an opening and a closing collision independently', () => {
    expect(tagNamespace(['<dsh-user>'])).toBe('dsh2')
    expect(tagNamespace(['</dsh-user>'])).toBe('dsh2')
  })
})
