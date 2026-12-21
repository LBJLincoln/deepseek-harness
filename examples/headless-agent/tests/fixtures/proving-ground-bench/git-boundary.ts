/**
 * Producer: the Git boundary of Proving Ground bench cells. A cell is a
 * `mkdtemp` directory under `<harness checkout>/.proving-ground/runs/<run>/`
 * with no `.git` of its own, so without this plugin Git in a cell finds the
 * harness repository and the operator's Git configuration. The plugin applies
 * three effects:
 *
 * - The harness repository's Git directory is a protected root of the read
 *   barrier. Every implementer session's confined shell and subprocesses see it
 *   as an empty directory, and the file tools refuse paths inside it, so from
 *   every directory a cell can reach, including the runs root and the checkout
 *   root, `git rev-parse`, `git log` and `git -C <checkout>` report "not a git
 *   repository". For an ordinary checkout that directory is `<checkout>/.git`,
 *   which `read-barrier-checkout.ts` also denies with the rest of the checkout;
 *   for a worktree checkout it is the common Git directory the worktree's
 *   `.git` file leads to, which lies outside the checkout, and Git reports that
 *   file's target as not a repository.
 * - `GIT_CEILING_DIRECTORIES` in `process.env` lists the runs root, so Git
 *   started in a cell without a sandbox also stops looking there.
 * - `GIT_CONFIG_GLOBAL` names the null device and `GIT_CONFIG_NOSYSTEM` is set,
 *   so no child reads the operator's global configuration (identity, signing
 *   key, signing program) or the system configuration, and the
 *   `GIT_AUTHOR_*` and `GIT_COMMITTER_*` variables carry the configured
 *   identity. A task that runs `git init` gets the cell as its top level and
 *   commits as that identity; the variables outrank a `user.*` setting the task
 *   writes into its own repository.
 *
 * The environment variables reach every child of this process, the bench
 * cells' shells included, because the subprocess runtime scrubs only
 * credential-shaped names, Git's environment-supplied configuration and
 * `DSH_*` names from the ambient environment. A checkout with no `.git` holds
 * no repository to protect. Out-of-process implementers and non-bash shells
 * run under their own environment and sandbox and are not covered.
 * @module
 */

import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { devNull } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type {} from '@deepseek-ai/dsh-read-barrier'

export const name = 'git-boundary'
export const inject = ['readBarrier']

/** Plugin config: the identity a cell's commits carry. */
export interface Config {
  /** Author and committer of every commit a child of this process makes. */
  identity: {
    /** Name Git records as author and committer. */
    name: string
    /** E-mail address Git records as author and committer. */
    email: string
  }
}

export const Config: z<Config> = z.object({
  identity: z.object({
    name: z.string().required(),
    email: z.string().required(),
  }).required(),
})

/** Name of the environment variable Git reads for directories it must not search upward through. */
const CEILING_VARIABLE = 'GIT_CEILING_DIRECTORIES'

/** This module's directory, five levels below the harness checkout root. */
const MODULE_DIRECTORY = dirname(fileURLToPath(import.meta.url))

/** Depth of this directory below the harness checkout root: `examples/headless-agent/tests/fixtures/proving-ground-bench`. */
const CHECKOUT_DEPTH = 5

/**
 * The canonical harness checkout this module lives in, with symlinks resolved,
 * because Git ignores a ceiling entry that is not a canonical path.
 * @returns the absolute checkout root.
 */
export function harnessCheckout(): string {
  let checkout = MODULE_DIRECTORY
  for (let level = 0; level < CHECKOUT_DEPTH; level++) checkout = dirname(checkout)
  return realpathSync(checkout)
}

/**
 * The absolute `<harness checkout>/.proving-ground/runs` directory.
 * @returns the runs root every bench cell workspace lives under.
 */
export function provingGroundRunsRoot(): string {
  return join(harnessCheckout(), '.proving-ground', 'runs')
}

/**
 * The Git directory that holds a checkout's repository: `<checkout>/.git` when
 * it is a directory; for a worktree checkout, whose `.git` file names a private
 * Git directory, the common directory that private directory's `commondir`
 * file names, which holds the objects, the refs and every worktree's private
 * directory.
 * @param checkout - the canonical checkout root.
 * @returns the canonical Git directory, or `undefined` when the checkout has no `.git`.
 * @throws when `.git` is a file without a `gitdir:` line.
 */
export function repositoryGitDirectory(checkout: string): string | undefined {
  const dotGit = join(checkout, '.git')
  if (!existsSync(dotGit)) return undefined
  if (statSync(dotGit).isDirectory()) return realpathSync(dotGit)
  const pointer = /^gitdir: (.+)$/m.exec(readFileSync(dotGit, 'utf8'))?.[1]
  if (pointer === undefined) throw new Error(`git-boundary: ${dotGit} is neither a directory nor a "gitdir:" file`)
  const privateDirectory = resolve(checkout, pointer.trim())
  const commondir = join(privateDirectory, 'commondir')
  if (!existsSync(commondir)) return realpathSync(privateDirectory)
  return realpathSync(resolve(privateDirectory, readFileSync(commondir, 'utf8').trim()))
}

/**
 * Mount the boundary: protect the harness repository's Git directory through
 * the read barrier, put the runs root in `GIT_CEILING_DIRECTORIES` after any
 * entries already there, turn off the global and system configuration, and set
 * the configured identity. Disposal withdraws the protection and restores each
 * variable's previous value, or removes it when it was unset.
 * @param ctx - the plugin's context; each part is one effect of it.
 * @param config - the identity cells commit as.
 */
export function apply(ctx: Context, config: Config): void {
  const checkout = harnessCheckout()
  const repository = repositoryGitDirectory(checkout)
  if (repository !== undefined) ctx.effect(() => ctx.readBarrier.protect(repository), `git-boundary: harness repository ${repository}`)
  ctx.effect(() => {
    const { name: identityName, email } = config.identity
    const assigned: Record<string, string> = {
      GIT_CONFIG_GLOBAL: devNull,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: identityName,
      GIT_AUTHOR_EMAIL: email,
      GIT_COMMITTER_NAME: identityName,
      GIT_COMMITTER_EMAIL: email,
    }
    const previous = new Map([CEILING_VARIABLE, ...Object.keys(assigned)].map(variable => [variable, process.env[variable]]))
    const runsRoot = join(checkout, '.proving-ground', 'runs')
    const ceiling = previous.get(CEILING_VARIABLE)?.split(delimiter).filter(entry => entry !== '') ?? []
    if (!ceiling.includes(runsRoot)) ceiling.push(runsRoot)
    Object.assign(process.env, { ...assigned, [CEILING_VARIABLE]: ceiling.join(delimiter) })
    return () => {
      for (const [variable, value] of previous) {
        if (value === undefined) Reflect.deleteProperty(process.env, variable)
        else process.env[variable] = value
      }
    }
  }, 'git-boundary: cell git environment')
}
