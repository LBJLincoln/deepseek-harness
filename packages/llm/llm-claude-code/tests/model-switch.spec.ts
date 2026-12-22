/**
 * The two readings that keep a session on the model the installation changed it
 * to: which message of a query reports such a change, and which model a
 * session's log says to ask.
 */

import { describe, expect, it } from 'vitest'
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { Session, SessionId } from '@deepseek-ai/dsh-session'
import { reportedModelSwitch, switchedModel } from '../src/model-switch.ts'
import {
  assistantMessage,
  DECLINED_NOTICE,
  declinedReport,
  overloadedReport,
  rateLimitEvent,
  successResult,
  textBlock,
} from './fixture.ts'

describe('reportedModelSwitch', () => {
  it('reads who declined, who answers instead, and why', () => {
    expect(reportedModelSwitch(declinedReport())).toEqual({
      from: 'first-model',
      to: 'second-model',
      reason: DECLINED_NOTICE,
    })
  })

  it('adds the provider\'s own explanation to the reason when it gave one', () => {
    expect(reportedModelSwitch(declinedReport({ api_refusal_explanation: 'It was flagged.' }))?.reason)
      .toBe(`${DECLINED_NOTICE}\n\nIt was flagged.`)
    expect(reportedModelSwitch(declinedReport({ content: '', api_refusal_explanation: 'It was flagged.' }))?.reason)
      .toBe('It was flagged.')
  })

  it('takes a report without a scope for a change of the session, as older installations mean it', () => {
    expect(reportedModelSwitch(declinedReport({ scope: undefined as never }))).toMatchObject({ to: 'second-model' })
  })

  it.each<[string, SDKMessage]>([
    ['an answer given outside the main conversation', declinedReport({ scope: 'local' })],
    ['a direction the installation no longer sends', declinedReport({ direction: 'revert' })],
    ['an overloaded model', overloadedReport()],
    ['a rate limit', rateLimitEvent({ status: 'rejected' })],
    ['an answer', assistantMessage(textBlock('hi'))],
    ['a result', successResult()],
  ])('reads no change from %s', (_case, message) => {
    expect(reportedModelSwitch(message)).toBeUndefined()
  })
})

describe('switchedModel', () => {
  const ROUTE = { provider: 'claude-code', model: 'default' }

  it('finds the latest change of the route and model a request names, and no other', () => {
    const session = Session.create(SessionId('s'))
    expect(switchedModel(session.events, ROUTE)).toBeUndefined()

    session.append('request/model-switch', { ...ROUTE, from: 'first', to: 'second', reason: 'declined' })
    session.append('request/model-switch', { ...ROUTE, from: 'second', to: 'third', reason: 'declined' })
    session.append('request/model-switch', { ...ROUTE, model: 'fast', from: 'small', to: 'smaller', reason: 'declined' })
    session.append('request/model-switch', { ...ROUTE, provider: 'other', from: 'a', to: 'b', reason: 'declined' })

    expect(switchedModel(session.events, ROUTE)).toBe('third')
    expect(switchedModel(session.events, { ...ROUTE, model: 'fast' })).toBe('smaller')
    expect(switchedModel(session.events, { ...ROUTE, model: 'slow' })).toBeUndefined()
  })
})
