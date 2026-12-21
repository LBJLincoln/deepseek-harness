/**
 * The bench read barrier, assembled as the composition mounts it (filesystem,
 * `read-barrier`, then `read-barrier-checkout`): a cell session's policy denies
 * the harness checkout, including its `.git` history, and grants its cell
 * workspace under `.proving-ground/runs/<run>/cell-*`; the grant leaves a
 * sibling cell and the run directory denied; disposing the plugin lifts the
 * denial.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdir, mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import LocalFileSystem from '@deepseek-ai/dsh-fs-local'
import ReadBarrierService from '@deepseek-ai/dsh-read-barrier'
import { Session, SESSION_FORMAT_VERSION, SessionId } from '@deepseek-ai/dsh-session'
import { provingGroundRunsRoot } from './git-boundary.ts'
import * as ReadBarrierCheckout from './read-barrier-checkout.ts'

const runsRoot = provingGroundRunsRoot()
const checkout = join(runsRoot, '..', '..')

let barrierRoot: string
let run: string
let cell: string
let ctx: Context
let plugins: Awaited<ReturnType<Context['plugin']>>[]
let checkoutPlugin: Awaited<ReturnType<Context['plugin']>>

/** A cell's agent: the session whose cwd is the cell workspace, reserved so it holds the implementer role. */
function cellAgent(cwd: string): Agent & { session: Session } {
  const id = SessionId('bench-cell')
  const session = Session.create(id, undefined, { version: SESSION_FORMAT_VERSION, id, createdAt: 0, cwd })
  return { id, session } as unknown as Agent & { session: Session }
}

/** Whether the barrier refuses the cell session a read of `path`. */
async function denied(agent: Agent & { session: Session }, path: string): Promise<boolean> {
  const policy = ctx.readBarrier.resolve({ session: agent.session })
  return await ctx.readBarrier.denies(policy, await ctx.fs.resolve(path))
}

beforeEach(async () => {
  barrierRoot = await realpath(await mkdtemp(join(tmpdir(), 'bench-read-barrier-')))
  await mkdir(runsRoot, { recursive: true })
  run = await mkdtemp(join(runsRoot, 'read-barrier-checkout-spec-'))
  cell = join(run, 'cell-a')
  await mkdir(join(run, 'cell-b'), { recursive: true })
  await mkdir(cell)
  ctx = new Context()
  plugins = [
    await ctx.plugin(LocalFileSystem, { cwd: cell }),
    await ctx.plugin(ReadBarrierService, { root: join(barrierRoot, 'verification') }),
  ]
  checkoutPlugin = await ctx.plugin(ReadBarrierCheckout)
})

afterEach(async () => {
  await checkoutPlugin.dispose()
  for (const plugin of plugins.reverse()) await plugin.dispose()
  await rm(run, { recursive: true, force: true })
  await rm(barrierRoot, { recursive: true, force: true })
})

describe('bench read barrier', () => {
  it('derives the checkout from the fixture location, two levels above the runs root', () => {
    expect(ReadBarrierCheckout.harnessCheckout()).toBe(checkout.replace(/\/$/, ''))
    expect(run.startsWith(`${ReadBarrierCheckout.harnessCheckout()}/.proving-ground/runs/`)).toBe(true)
  })

  it('lists the checkout among the denied directories and grants the cell workspace', () => {
    const agent = cellAgent(cell)
    ctx.readBarrier.reserve(agent)
    const policy = ctx.readBarrier.resolve({ session: agent.session })
    expect(policy.role).toBe('implementer')
    expect(policy.denied).toContain(ReadBarrierCheckout.harnessCheckout())
    expect(policy.granted).toBe(cell)
  })

  it('denies the checkout files and its git directory to a cell session', async () => {
    const agent = cellAgent(cell)
    ctx.readBarrier.reserve(agent)
    expect(await denied(agent, join(checkout, 'package.json'))).toBe(true)
    expect(await denied(agent, join(checkout, '.git'))).toBe(true)
    expect(await denied(agent, join(checkout, 'packages'))).toBe(true)
  })

  it('keeps the cell workspace readable while the rest of its run stays denied', async () => {
    const agent = cellAgent(cell)
    ctx.readBarrier.reserve(agent)
    ctx.readBarrier.denyFor(agent.session, run)
    expect(await denied(agent, cell)).toBe(false)
    expect(await denied(agent, join(cell, 'src', 'index.js'))).toBe(false)
    expect(await denied(agent, join(run, 'cell-b', 'src', 'index.js'))).toBe(true)
    expect(await denied(agent, join(run, 'plan.json'))).toBe(true)
  })

  it('keeps the cell workspace readable without the runner registering the run directory', async () => {
    const agent = cellAgent(cell)
    ctx.readBarrier.reserve(agent)
    expect(await denied(agent, join(cell, 'src', 'index.js'))).toBe(false)
    expect(await denied(agent, join(run, 'cell-b'))).toBe(true)
  })

  it('denies the checkout to no session that holds no denied role', async () => {
    const agent = cellAgent(cell)
    expect(await denied(agent, join(checkout, 'package.json'))).toBe(false)
  })

  it('lifts the denial when the plugin is disposed', async () => {
    const agent = cellAgent(cell)
    ctx.readBarrier.reserve(agent)
    await checkoutPlugin.dispose()
    expect(ctx.readBarrier.resolve({ session: agent.session }).denied).not.toContain(ReadBarrierCheckout.harnessCheckout())
    expect(await denied(agent, join(checkout, 'package.json'))).toBe(false)
  })
})
