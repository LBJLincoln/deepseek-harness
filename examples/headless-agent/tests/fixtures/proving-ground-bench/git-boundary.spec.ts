/**
 * The bench Git boundary: a bash command in a cell under the Proving Ground
 * runs root cannot find the harness checkout's repository, a repository the
 * task initialises itself is found and commits as the configured identity
 * whatever the operator's global configuration says, an implementer session's
 * confined shell sees no harness repository from any directory it can reach,
 * and disposing the plugin restores the previous environment and withdraws the
 * protected root. The assembly mounts the plugin beside the filesystem, the
 * read barrier, the subprocess runtime and a bash executor, as the cordis.yml
 * entries do.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { devNull, tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { LocalBashExecutor } from '@deepseek-ai/dsh-bash-local'
import { SandboxBashExecutor } from '@deepseek-ai/dsh-bash-sandbox'
import LocalFileSystem from '@deepseek-ai/dsh-fs-local'
import ReadBarrierService from '@deepseek-ai/dsh-read-barrier'
import { LocalSandboxProvider } from '@deepseek-ai/dsh-sandbox-local'
import SandboxPolicyService from '@deepseek-ai/dsh-sandbox-policy'
import { SessionId } from '@deepseek-ai/dsh-session'
import type { Session } from '@deepseek-ai/dsh-session'
import LocalSubprocessRuntime from '@deepseek-ai/dsh-subprocess-local'
import * as GitBoundary from './git-boundary.ts'

const IDENTITY_VARIABLES = ['GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL'] as const
const VARIABLES = ['GIT_CEILING_DIRECTORIES', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM', ...IDENTITY_VARIABLES] as const
const CONFIG = { identity: { name: 'Bench cell', email: 'cell@bench.invalid' } }
const runsRoot = GitBoundary.provingGroundRunsRoot()
const checkout = GitBoundary.harnessCheckout()
const bwrapUsable = spawnSync('bwrap', ['--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc', '--', 'true'], { timeout: 5_000, stdio: 'ignore' }).status === 0

let ambient: Map<string, string | undefined>
let run: string
let cell: string
let ctx: Context
let boundary: Awaited<ReturnType<Context['plugin']>>

beforeEach(async () => {
  ambient = new Map(VARIABLES.map(variable => [variable, process.env[variable]]))
  for (const variable of VARIABLES) Reflect.deleteProperty(process.env, variable)
  await mkdir(runsRoot, { recursive: true })
  run = await mkdtemp(join(runsRoot, 'git-boundary-spec-'))
  cell = join(run, 'cell-x')
  await mkdir(cell)
  ctx = new Context()
  await ctx.plugin(LocalFileSystem, { cwd: cell })
  await ctx.plugin(ReadBarrierService, { root: join(run, 'verification') })
  boundary = await ctx.plugin(GitBoundary, CONFIG)
  await ctx.plugin(LocalSubprocessRuntime)
})

afterEach(async () => {
  await ctx.fiber.dispose()
  await rm(run, { recursive: true, force: true })
  for (const [variable, value] of ambient) {
    if (value === undefined) Reflect.deleteProperty(process.env, variable)
    else process.env[variable] = value
  }
})

/** Dispose the beforeEach mount, set `values` in the ambient environment, and mount the plugin again. */
async function remount(values: Partial<Record<(typeof VARIABLES)[number], string>>): Promise<void> {
  await boundary.dispose()
  Object.assign(process.env, values)
  boundary = await ctx.plugin(GitBoundary, CONFIG)
}

/** Mount the unconfined local bash executor. */
async function localShell(): Promise<void> {
  await ctx.plugin(LocalBashExecutor, { timeoutMs: 10_000, graceMs: 200 })
}

/** A cell session whose cwd is the cell, held as the implementer the way the environment runner holds it, and denied its run directory. */
function implementerSession(): Session {
  const id = SessionId('git-boundary-cell')
  const session = { id, header: { version: 0, id, createdAt: 0, cwd: cell }, events: [] } as unknown as Session
  ctx.readBarrier.reserve({ id, session } as never)
  ctx.readBarrier.denyFor(session, run)
  return session
}

/** Run one command through `ctx.shell` with the cell as the working directory, under `session`'s sandbox policy when one is given. */
function sh(command: string, session?: Session) {
  const sandboxPolicy = session === undefined ? undefined : ctx.sandboxPolicy.resolve({ session })
  return ctx.shell.run(ctx.shell.resolve({ command, workdir: cell, ...sandboxPolicy === undefined ? {} : { sandboxPolicy } }))
}

describe('bench git boundary environment', () => {
  it('sets the ceiling to the runs root, turns off the global and system configuration, and sets the identity', () => {
    expect(runsRoot.endsWith(join('.proving-ground', 'runs'))).toBe(true)
    expect(process.env.GIT_CEILING_DIRECTORIES).toBe(runsRoot)
    expect(process.env.GIT_CONFIG_GLOBAL).toBe(devNull)
    expect(process.env.GIT_CONFIG_NOSYSTEM).toBe('1')
    expect(IDENTITY_VARIABLES.map(variable => process.env[variable])).toEqual(['Bench cell', 'cell@bench.invalid', 'Bench cell', 'cell@bench.invalid'])
  })

  it('keeps ceiling entries that were already set', async () => {
    await remount({ GIT_CEILING_DIRECTORIES: '/already/there' })
    expect(process.env.GIT_CEILING_DIRECTORIES).toBe(['/already/there', runsRoot].join(delimiter))
  })

  it('does not list the runs root twice', async () => {
    await remount({ GIT_CEILING_DIRECTORIES: runsRoot })
    expect(process.env.GIT_CEILING_DIRECTORIES).toBe(runsRoot)
  })

  it('restores the previous values on dispose', async () => {
    await remount({ GIT_CEILING_DIRECTORIES: '/already/there', GIT_CONFIG_GLOBAL: '/operator/.gitconfig', GIT_CONFIG_NOSYSTEM: '0', GIT_AUTHOR_NAME: 'Operator' })
    await boundary.dispose()
    expect(process.env.GIT_CEILING_DIRECTORIES).toBe('/already/there')
    expect(process.env.GIT_CONFIG_GLOBAL).toBe('/operator/.gitconfig')
    expect(process.env.GIT_CONFIG_NOSYSTEM).toBe('0')
    expect(process.env.GIT_AUTHOR_NAME).toBe('Operator')
    expect(process.env.GIT_COMMITTER_NAME).toBeUndefined()
  })

  it('removes the variables on dispose when they were unset', async () => {
    await boundary.dispose()
    for (const variable of VARIABLES) expect(process.env[variable]).toBeUndefined()
  })

  it('refuses a configuration without an identity', async () => {
    await boundary.dispose()
    await expect(ctx.plugin(GitBoundary, {} as unknown as GitBoundary.Config)).rejects.toThrow()
  })
})

describe('bench git boundary in an unconfined cell shell', () => {
  beforeEach(localShell)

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
    const previous = new Map(names.map(variable => [variable, process.env[variable]]))
    Object.assign(process.env, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'credential.interactive', GIT_CONFIG_VALUE_0: 'false' })
    try {
      const result = await sh('git init -q && git rev-parse --show-toplevel')
      expect(result.stderr.text).toBe('')
      expect(result.exitCode).toBe(0)
      expect(result.stdout.text.trim()).toBe(await realpath(cell))
    } finally {
      for (const [variable, value] of previous) {
        if (value === undefined) Reflect.deleteProperty(process.env, variable)
        else process.env[variable] = value
      }
    }
  })

  it('commits as the configured identity when the operator configuration signs with a missing program', async () => {
    const operator = join(run, 'operator.gitconfig')
    await writeFile(operator, '[user]\n\tname = Operator\n\temail = operator@example.invalid\n[commit]\n\tgpgsign = true\n[gpg]\n\tprogram = /nonexistent/sign\n')
    await remount({ GIT_CONFIG_GLOBAL: operator })
    const result = await sh('git init -q && echo x > f && git add f && git commit -q -m probe && git log -1 --format="%an <%ae> %G?"')
    expect(result.stderr.text).toBe('')
    expect(result.exitCode).toBe(0)
    expect(result.stdout.text.trim()).toBe('Bench cell <cell@bench.invalid> N')
  })
})

describe('bench git boundary protected root', () => {
  it('denies the harness repository to an implementer session until disposed', async () => {
    const repository = GitBoundary.repositoryGitDirectory(checkout)
    expect(repository).toBeDefined()
    const session = implementerSession()
    expect(ctx.readBarrier.resolve({ session }).denied).toContain(repository)
    await boundary.dispose()
    expect(ctx.readBarrier.resolve({ session }).denied).not.toContain(repository)
  })
})

describe.skipIf(!bwrapUsable)('bench git boundary in a confined cell shell', () => {
  beforeEach(async () => {
    await ctx.plugin(LocalSandboxProvider, {})
    await ctx.plugin(SandboxPolicyService, { mode: 'workspace-write', workspaceRoot: cell })
    await ctx.plugin(SandboxBashExecutor, { cwd: cell, timeoutMs: 30_000 })
  })

  it.each([
    ['the cell', 'git rev-parse --show-toplevel'],
    ['the runs root', 'cd ../.. && git rev-parse --show-toplevel'],
    ['the checkout root', `cd ${JSON.stringify(checkout)} && git rev-parse --show-toplevel`],
    ['git -C the checkout', `git -C ${JSON.stringify(checkout)} log -1 --format=%H`],
  ])('reports no repository from %s', async (_where, command) => {
    const result = await sh(command, implementerSession())
    expect(result.exitCode).not.toBe(0)
    expect(result.stdout.text).toBe('')
    expect(result.stderr.text).toContain('not a git repository')
  })

  it('names the cell and commits once the task initialises its own repository', async () => {
    const result = await sh('git init -q && echo x > f && git add f && git commit -q -m probe && git rev-parse --show-toplevel', implementerSession())
    expect(result.stderr.text).toBe('')
    expect(result.exitCode).toBe(0)
    expect(result.stdout.text.trim()).toBe(await realpath(cell))
  })
})

describe('repositoryGitDirectory', () => {
  let base: string

  beforeEach(() => {
    base = realpathSync(mkdtempSync(join(tmpdir(), 'git-boundary-layout-')))
  })

  afterEach(() => {
    rmSync(base, { recursive: true, force: true })
  })

  it('answers the .git directory of an ordinary checkout', () => {
    mkdirSync(join(base, 'main', '.git'), { recursive: true })
    expect(GitBoundary.repositoryGitDirectory(join(base, 'main'))).toBe(join(base, 'main', '.git'))
  })

  it('answers the common directory a worktree checkout leads to', () => {
    mkdirSync(join(base, 'main', '.git', 'worktrees', 'w'), { recursive: true })
    writeFileSync(join(base, 'main', '.git', 'worktrees', 'w', 'commondir'), '../..\n')
    mkdirSync(join(base, 'w'))
    writeFileSync(join(base, 'w', '.git'), 'gitdir: ../main/.git/worktrees/w\n')
    expect(GitBoundary.repositoryGitDirectory(join(base, 'w'))).toBe(join(base, 'main', '.git'))
  })

  it('answers the named directory when it has no commondir', () => {
    mkdirSync(join(base, 'separate.git'))
    mkdirSync(join(base, 'w'))
    writeFileSync(join(base, 'w', '.git'), `gitdir: ${join(base, 'separate.git')}\n`)
    expect(GitBoundary.repositoryGitDirectory(join(base, 'w'))).toBe(join(base, 'separate.git'))
  })

  it('answers nothing for a checkout without .git', () => {
    expect(GitBoundary.repositoryGitDirectory(base)).toBeUndefined()
  })

  it('refuses a .git file without a gitdir line', () => {
    writeFileSync(join(base, '.git'), 'not a pointer\n')
    expect(() => GitBoundary.repositoryGitDirectory(base)).toThrow('neither a directory nor a "gitdir:" file')
  })
})
