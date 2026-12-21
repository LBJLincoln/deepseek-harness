import type { SpawnOptions } from '@anthropic-ai/claude-agent-sdk'
import { describe, expect, it } from 'vitest'
import { claudeSpawnSpec } from '../src/process.ts'

const CMD_EXECUTABLE = String.raw`C:\Windows\System32\cmd.exe`

function options(command: string): SpawnOptions {
  return {
    command,
    args: ['--output-format', 'stream-json'],
    cwd: String.raw`C:\workspace`,
    env: { PATH: String.raw`C:\Windows\System32` },
    signal: new AbortController().signal,
  }
}

describe('Windows batch shim shell', () => {
  it.each(['cmd', 'bat'])(
    'starts a .%s shim with the absolute cmd.exe it was given, never the bare name',
    (extension) => {
      const command = String.raw`C:\Users\dev\npm\claude.${extension}`
      const { argv, env } = claudeSpawnSpec(options(command), 5, CMD_EXECUTABLE, 'win32')

      expect(argv[0]).toBe(CMD_EXECUTABLE)
      expect(argv).not.toContain('cmd.exe')
      expect(argv.slice(1, 6)).toEqual([
        '/d', '/v:off', '/s', '/c', '%DSH_CLAUDE_CODE_EXECUTABLE%',
      ])
      expect(env?.DSH_CLAUDE_CODE_EXECUTABLE).toBe(`"${command}"`)
    },
  )

  it('leaves a native executable and a non-win32 host without a shell', () => {
    expect(claudeSpawnSpec(options(String.raw`C:\bin\claude.exe`), 5, CMD_EXECUTABLE, 'win32').argv)
      .toEqual([String.raw`C:\bin\claude.exe`, '--output-format', 'stream-json'])
    expect(claudeSpawnSpec(options('/opt/claude.cmd'), 5, CMD_EXECUTABLE, 'linux').argv[0])
      .toBe('/opt/claude.cmd')
  })
})
