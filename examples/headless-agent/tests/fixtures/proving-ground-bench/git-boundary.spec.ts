/**
 * The bench Git ceiling: a bash command in a cell under the Proving Ground runs
 * root cannot find the harness checkout's repository, a repository the task
 * initialises itself is still found, and disposing the plugin restores the
 * previous `GIT_CEILING_DIRECTORIES`. The assembly mounts the plugin beside the
 * subprocess runtime and the local bash executor, as the cordis.yml entries do.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { LocalBashExecutor } from '@deepseek-ai/dsh-bash-local'
import LocalSubprocessRuntime from '@deepseek-ai/dsh-subprocess-local'
import * as GitBoundary from './git-boundary.ts'

const CEILING = 'GIT_CEILING_DIRECTORIES'
const runsRoot = GitBoundary.provingGroundRunsRoot()
const checkout = join(runsRoot, '..', '..')

let previous: string | undefined
let run: string
let cell: string
let ctx: Context
let boundary: Awaited<ReturnType<Context['plugin']>>
let executor: Awaited<ReturnType<Context['plugin']>>
let subprocess: Awaited<ReturnType<Context['plugin']>>

beforeEach(async () => {
  previous = process.env[CEILING]
  Reflect.deleteProperty(process.env, CEILING)
  await mkdir(runsRoot, { recursive: true })
  run = await mkdtemp(join(runsRoot, 'git-boundary-spec-'))
  cell = join(run, 'cell-x')
  await mkdir(cell)
  ctx = new Context()
  boundary = await ctx.plugin(GitBoundary)
  subprocess = await ctx.plugin(LocalSubprocessRuntime)
  executor = await ctx.plugin(LocalBashExecutor, { timeoutMs: 10_000, graceMs: 200 })
})

afterEach(async () => {
  await executor.dispose()
  await subprocess.dispose()
  await boundary.dispose()
  await rm(run, { recursive: true, force: true })
  if (previous === undefined) Reflect.deleteProperty(process.env, CEILING)
  else process.env[CEILING] = previous
})

/** Dispose the beforeEach mount, set `value` as the ambient ceiling, and mount the plugin again. */
async function remount(value: string | undefined): Promise<void> {
  await boundary.dispose()
  if (value === undefined) Reflect.deleteProperty(process.env, CEILING)
  else process.env[CEILING] = value
  boundary = await ctx.plugin(GitBoundary)
}

/** Run one command through `ctx.shell` with the cell as the working directory. */
function sh(command: string) {
  return ctx.shell.run(ctx.shell.resolve({ command, workdir: cell }))
}

describe('bench git boundary', () => {
  it('sets the ceiling to the runs root of the checkout this module lives in', () => {
    expect(runsRoot.endsWith(join('.proving-ground', 'runs'))).toBe(true)
    expect(process.env[CEILING]).toBe(runsRoot)
  })

  it('keeps ceiling entries that were already set', async () => {
    await remount('/already/there')
    expect(process.env[CEILING]).toBe(['/already/there', runsRoot].join(delimiter))
  })

  it('does not list the runs root twice', async () => {
    await remount(runsRoot)
    expect(process.env[CEILING]).toBe(runsRoot)
  })

  it('reports no repository for a cell without its own', async () => {
    const result = await sh('git rev-parse --show-toplevel')
    expect(result.exitCode).not.toBe(0)
    expect(result.stderr.text).toContain('not a git repository')
    expect(result.stdout.text).not.toContain(checkout)
    expect(result.stderr.text).not.toContain(checkout)
  })

  it('names the cell once the task initialises its own repository', async () => {
    const result = await sh('git init -q && git rev-parse --show-toplevel')
    expect(result.exitCode).toBe(0)
    expect(result.stdout.text.trim()).toBe(await realpath(cell))
  })

  it('names the cell when the parent environment supplies git configuration', async () => {
    const names = ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0']
    const ambient = new Map(names.map(name => [name, process.env[name]]))
    Object.assign(process.env, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'credential.interactive', GIT_CONFIG_VALUE_0: 'false' })
    try {
      const result = await sh('git init -q && git rev-parse --show-toplevel')
      expect(result.stderr.text).toBe('')
      expect(result.exitCode).toBe(0)
      expect(result.stdout.text.trim()).toBe(await realpath(cell))
    } finally {
      for (const [name, value] of ambient) {
        if (value === undefined) Reflect.deleteProperty(process.env, name)
        else process.env[name] = value
      }
    }
  })

  it('restores the previous value on dispose', async () => {
    await remount('/already/there')
    await boundary.dispose()
    expect(process.env[CEILING]).toBe('/already/there')
  })

  it('removes the variable on dispose when it was unset', async () => {
    await boundary.dispose()
    expect(process.env[CEILING]).toBeUndefined()
  })
})
