/**
 * The bench composition mounts the confining filesystem backend: the `write`
 * tool refuses an absolute path outside the cell workspace with the sandbox
 * denial marker and leaves no file behind, while a relative path inside the
 * workspace is created. The assembly mirrors the cordis.yml entries for the
 * sandbox policy, the backend, the tool runtime and the filesystem tools.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Context } from '@deepseek-ai/cordis'
import { CallId } from '@deepseek-ai/dsh-llm'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import SandboxPolicyService from '@deepseek-ai/dsh-sandbox-policy'
import { SandboxedFileSystem } from '@deepseek-ai/dsh-fs-sandbox'
import * as ToolFs from '@deepseek-ai/dsh-tool-fs'

const COMPOSITION = join(dirname(fileURLToPath(import.meta.url)), 'cordis.yml')

let base: string
let workspace: string
let outside: string
let ctx: Context
let fiber: Awaited<ReturnType<Context['plugin']>>

beforeEach(async () => {
  // Under the home directory rather than tmpdir: workspace-write grants tmpdir,
  // so an outside directory there would be legitimately writable.
  base = await mkdtemp(join(homedir(), '.dsh-bench-confine-'))
  workspace = join(base, 'ws')
  outside = join(base, 'out')
  await mkdir(workspace)
  await mkdir(outside)
  ctx = new Context()
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(SandboxPolicyService, { mode: 'workspace-write', workspaceRoot: workspace })
  fiber = await ctx.plugin(SandboxedFileSystem, { cwd: workspace })
  await ctx.plugin(ToolFs)
})

afterEach(async () => {
  await fiber.dispose()
  await rm(base, { recursive: true, force: true })
})

/** A cell agent whose session cwd is the workspace. */
function cellAgent(): never {
  return {
    id: 'agent-cell',
    session: {
      header: { version: 0, id: 'sess-cell', createdAt: 0, cwd: workspace },
      events: [{ type: 'turn/start' }],
      append: () => {},
    },
  } as never
}

function write(filePath: string) {
  return ctx.tools.execute({
    signal: new AbortController().signal,
    callId: CallId('call-confine'),
    name: 'write',
    arguments: { file_path: filePath, content: 'x' },
    agent: cellAgent(),
  })
}

function text(result: { content: { type: string; text?: string }[] }): string {
  return result.content.filter(block => block.type === 'text').map(block => block.text).join('')
}

describe('bench write confinement', () => {
  it('refuses an absolute path outside the workspace and writes nothing', async () => {
    const path = join(outside, 'eval.js')
    const result = await write(path)
    expect(result.isError).toBe(true)
    expect(text(result)).toContain('[sandbox: file access denied under workspace-write mode]')
    expect(existsSync(path)).toBe(false)
  })

  it('creates a relative path inside the workspace', async () => {
    const result = await write('src/eval.js')
    expect(result.isError).not.toBe(true)
    expect(text(result)).toContain('Created file')
    expect(existsSync(join(workspace, 'src', 'eval.js'))).toBe(true)
  })
})

describe('bench composition', () => {
  it('mounts the confining backend and not the unfenced local one', () => {
    const composition = readFileSync(COMPOSITION, 'utf8')
    expect(composition).toContain('@deepseek-ai/dsh-fs-sandbox')
    expect(composition).not.toContain('@deepseek-ai/dsh-fs-local')
  })
})
