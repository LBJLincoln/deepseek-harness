// @vitest-environment jsdom
// Assembled model-switch snapshot: boots the real built `packages/client/*/lib/
// client.js` bundles against the keyless FixtureApiClient transport, opens the
// fixture session, and pins what its turn 73 shows for a `request/model-switch`
// record: the notice that names both models and the provider's reason, directly
// above the answer the new model gave. The answer itself does not say that
// another model wrote it.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { installAssembledBootEnv, mountAssembledApp, noticeShape, REFRESHING_GOLDEN } from './assembled-boot.ts'

const EXPECTED = join(process.cwd(), 'apps/web/tests/snapshots/model-switch-notice/history-turn.expected.txt')

installAssembledBootEnv()

it('tells the reader above the answer that another model gave it, and why', async () => {
  mountAssembledApp()

  const tree = await screen.findByRole('tree', { name: 'Sessions' }, { timeout: 10_000 })
  fireEvent.click(await within(tree).findByText('Fixture 历史会话'))
  const notice = await waitFor(() => {
    const found = noticeShape('model-switch')
    expect(found).toBeDefined()
    return found!
  }, { timeout: 10_000 })

  const next = document.querySelector('[data-chat-flow-kind="model-switch"]')?.nextElementSibling
  const shape = `${notice}\nabove=${next?.getAttribute('data-chat-flow-kind') ?? '<absent>'}: ${next?.textContent?.trim() ?? ''}`
  if (REFRESHING_GOLDEN) {
    mkdirSync(dirname(EXPECTED), { recursive: true })
    writeFileSync(EXPECTED, shape)
  }
  await expect(shape).toMatchFileSnapshot(EXPECTED)
})
