import type { Context } from '@deepseek-ai/cordis'
import type { ConversationNodeDefinition, ModelSwitchNode } from '@deepseek-ai/dsh-client-runtime/client'
import { chatNode } from './common.ts'

declare module '@deepseek-ai/dsh-client-ui-conversation/client' {
  interface ChatNodeDataMap {
    /** A model declined a request and another one answers the session from here on. */
    'model-switch': ModelSwitchNode
  }
}

/**
 * Notice Definition for a change of the model that answers the session. The
 * record precedes the answer it explains, so its own position puts the notice
 * above that answer.
 */
export const modelSwitchDefinition: ConversationNodeDefinition<ModelSwitchNode> = {
  kind: 'model-switch',
  target: 'chat',
  match: event => event.type === 'request/model-switch'
    ? { id: String(event.seq), role: 'start' }
    : null,
  start: (_context, match) => {
    if (match.event.type !== 'request/model-switch') {
      throw new Error('model-switch start requires a request/model-switch event')
    }
    const { from, to, reason } = match.event.data
    return { kind: 'model-switch', seq: match.event.seq, time: match.event.time, from, to, reason }
  },
  update: context => context.state,
  buildViewNode: context => context.state === undefined
    ? null
    : chatNode(context, 'model-switch', context.state.seq, context.state),
}

/**
 * Register the model-change notice contribution.
 * @param ctx - owning UI Conversation context.
 */
export function registerModelSwitchConversationNode(ctx: Context): void {
  ctx.conversationEvents.register(modelSwitchDefinition)
}
