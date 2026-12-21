/**
 * Producer: the harness checkout as a denied read root for Proving Ground bench
 * cells. A cell workspace is a directory under
 * `<harness checkout>/.proving-ground/runs/<run>/`, so without this root a
 * model in a cell reads the harness repository's files and `.git` history
 * through the file tools. On apply this plugin registers the checkout through
 * `ctx.readBarrier.protect`; the checkout is a strict ancestor of every cell
 * workspace, so the barrier denies the rest of the checkout and leaves the
 * session's own workspace readable.
 *
 * The checkout comes from `git-boundary.ts`'s `harnessCheckout()`, which
 * derives it from the fixture's own location, not `process.cwd()`, which is
 * the run directory during a run. The root is denied to every `implementer` and `judge` session of
 * the process; the barrier denies a session of any other role nothing. Mount it
 * after `read-barrier`. Out-of-process implementers and non-bash shells read
 * under their own environment and are not covered.
 * @module
 */

import type { Context } from '@deepseek-ai/cordis'
import '@deepseek-ai/dsh-read-barrier'
import { harnessCheckout } from './git-boundary.ts'

export { harnessCheckout }

export const name = 'read-barrier-checkout'
export const inject = ['readBarrier']

/**
 * Deny the harness checkout to cell sessions for as long as the plugin lives.
 * @param ctx - the plugin's context; the registration is one effect of it.
 */
export function apply(ctx: Context): void {
  ctx.readBarrier.protect(harnessCheckout())
}
