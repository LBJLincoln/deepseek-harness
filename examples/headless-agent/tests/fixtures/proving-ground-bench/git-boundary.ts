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
 *   repository". For a worktree checkout, whose `.git` is a file, the protected
 *   directory is the common Git directory that file leads to, and Git reports
 *   that file's target as not a repository.
 * - `GIT_CEILING_DIRECTORIES` in `process.env` lists the runs root, so Git
 *   started in a cell without a sandbox also stops looking there.
 * - `GIT_CONFIG_GLOBAL` names the configured file in place of the operator's
 *   global configuration (identity, signing key and signing program), and
 *   `GIT_CONFIG_NOSYSTEM` drops the system configuration, so a task that runs
 *   `git init` gets the cell as its top level and commits as that file's
 *   identity.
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
import { delimiter, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type {} from '@deepseek-ai/dsh-read-barrier'

export const name = 'git-boundary'
export const inject = ['readBarrier']

/** Plugin config: the Git configuration a cell reads instead of the operator's. */
export interface Config {
  /** Git configuration file every child of this process reads as its global configuration, resolved against this module's directory. */
  globalConfig: string
}

export const Config: z<Config> = z.object({
  globalConfig: z.string().required(),
})

/** Name of the environment variable Git reads for directories it must not search upward through. */
const CEILING_VARIABLE = 'GIT_CEILING_DIRECTORIES'

/** Name of the environment variable naming the file Git reads as its global configuration. */
const GLOBAL_CONFIG_VARIABLE = 'GIT_CONFIG_GLOBAL'

/** Name of the environment variable that stops Git from reading its system configuration. */
const NO_SYSTEM_CONFIG_VARIABLE = 'GIT_CONFIG_NOSYSTEM'

/** This module's directory, which `Config.globalConfig` resolves against. */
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
 * entries already there, and name the configured global configuration with
 * the system configuration off. Disposal withdraws the protection and restores
 * each variable's previous value, or removes it when it was unset.
 * @param ctx - the plugin's context; each part is one effect of it.
 * @param config - the global configuration file cells read.
 * @throws when the configured global configuration file does not exist.
 */
export function apply(ctx: Context, config: Config): void {
  const globalConfig = resolve(MODULE_DIRECTORY, config.globalConfig)
  if (!existsSync(globalConfig)) throw new Error(`git-boundary: globalConfig ${JSON.stringify(config.globalConfig)} resolves to ${globalConfig}, which does not exist`)
  const checkout = harnessCheckout()
  const repository = repositoryGitDirectory(checkout)
  if (repository !== undefined) ctx.effect(() => ctx.readBarrier.protect(repository), `git-boundary: harness repository ${repository}`)
  ctx.effect(() => {
    const names = [CEILING_VARIABLE, GLOBAL_CONFIG_VARIABLE, NO_SYSTEM_CONFIG_VARIABLE]
    const previous = new Map(names.map(variable => [variable, process.env[variable]]))
    const runsRoot = join(checkout, '.proving-ground', 'runs')
    const ceiling = previous.get(CEILING_VARIABLE)?.split(delimiter).filter(entry => entry !== '') ?? []
    if (!ceiling.includes(runsRoot)) ceiling.push(runsRoot)
    process.env[CEILING_VARIABLE] = ceiling.join(delimiter)
    process.env[GLOBAL_CONFIG_VARIABLE] = globalConfig
    process.env[NO_SYSTEM_CONFIG_VARIABLE] = '1'
    return () => {
      for (const [variable, value] of previous) {
        if (value === undefined) Reflect.deleteProperty(process.env, variable)
        else process.env[variable] = value
      }
    }
  }, 'git-boundary: cell git environment')
}
