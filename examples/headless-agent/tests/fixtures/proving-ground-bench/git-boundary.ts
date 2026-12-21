/**
 * Producer: the Git ceiling for Proving Ground bench cells. A cell is a
 * `mkdtemp` directory under `<harness checkout>/.proving-ground/runs/<run>/`
 * with no `.git` of its own, so without a ceiling `git rev-parse`, `git status`,
 * `git diff` and `git log` in a cell find the harness repository and `git add`,
 * `git commit` and `git stash` change it. On apply this plugin sets
 * `GIT_CEILING_DIRECTORIES` in `process.env` to the runs root, so Git stops
 * looking for a repository there: a cell reports "not a git repository" unless
 * the task runs `git init`, in which case Git names the cell.
 *
 * The runs root comes from this module's own location, not `process.cwd()`.
 * The variable reaches children of the bash executor because the subprocess
 * runtime scrubs only credential-shaped and `DSH_*` names from the ambient
 * environment. Out-of-process implementers and non-bash shells run under their
 * own environment and are not covered.
 * @module
 */

import { realpathSync } from 'node:fs'
import { delimiter, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'

/** Name of the environment variable Git reads for directories it must not search upward through. */
const CEILING_VARIABLE = 'GIT_CEILING_DIRECTORIES'

/** Depth of this directory below the harness checkout root: `examples/headless-agent/tests/fixtures/proving-ground-bench`. */
const CHECKOUT_DEPTH = 5

/**
 * The absolute `<harness checkout>/.proving-ground/runs` directory, with the
 * checkout derived from this module's location and symlinks resolved, because
 * Git ignores a ceiling entry that is not a canonical path.
 * @returns the runs root every bench cell workspace lives under.
 */
export function provingGroundRunsRoot(): string {
  let checkout = dirname(fileURLToPath(import.meta.url))
  for (let level = 0; level < CHECKOUT_DEPTH; level++) checkout = dirname(checkout)
  return join(realpathSync(checkout), '.proving-ground', 'runs')
}

/**
 * Mount the Git ceiling: put the runs root in `GIT_CEILING_DIRECTORIES` after
 * any entries already there, and restore the previous value (or remove the
 * variable when it was unset) when the plugin is disposed.
 * @param ctx - the plugin's context; the ceiling is one effect of it.
 */
export function apply(ctx: Context): void {
  ctx.effect(() => {
    const previous = process.env[CEILING_VARIABLE]
    const runsRoot = provingGroundRunsRoot()
    const entries = previous === undefined ? [] : previous.split(delimiter).filter(entry => entry !== '')
    if (!entries.includes(runsRoot)) entries.push(runsRoot)
    process.env[CEILING_VARIABLE] = entries.join(delimiter)
    return () => {
      if (previous === undefined) Reflect.deleteProperty(process.env, CEILING_VARIABLE)
      else process.env[CEILING_VARIABLE] = previous
    }
  })
}
