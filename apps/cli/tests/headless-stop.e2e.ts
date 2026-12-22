import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startMockLlmServer } from '@deepseek-ai/dsh-llm-mock-server'
import { LOADER_SMOKE_TEST_TIMEOUT_MS, resolveExampleLaunch } from '@deepseek-ai/dsh-loader-smoke'
import { execa } from 'execa'
import { describe, expect, it, vi } from 'vitest'

const dshBinScript = fileURLToPath(new URL('../src/bin.ts', import.meta.url))
const tsconfigPath = fileURLToPath(new URL('../../../tsconfig.json', import.meta.url))
const TASK = 'Serve the page with serve.mjs, then stop your test servers.'

describe.skipIf(process.platform === 'win32')('one-shot run stopped by SIGTERM (real program, model that never answers)', () => {
  it('says that the task is not finished, names the session it kept, and exits 1', async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'dsh-headless-stop-'))
    const home = join(cwd, '.dsh')
    const server = await startMockLlmServer({ sequence: ['stall'], repeatLast: true })
    const launch = resolveExampleLaunch({
      srcBin: dshBinScript,
      configArgs: ['--profile', 'headless', '--task-file', '-'],
      tsconfigPath,
      env: {
        DSH_HOME: home,
        DSH_AGENTS_HOME: join(cwd, '.agents'),
        DSH_TELEMETRY_DISABLED: '1',
        DEEPSEEK_API_KEY: 'keyless-stop',
        DEEPSEEK_BASE_URL: server.baseURL,
      },
    })
    const program = execa(launch.command, launch.args, {
      cwd,
      env: launch.env,
      input: TASK,
      reject: false,
      stripFinalNewline: false,
      killSignal: 'SIGKILL',
      timeout: 30_000,
    })
    try {
      const asked = vi.waitFor(() => {
        expect(JSON.stringify(server.requests.map(request => request.body))).toContain(TASK)
      }, { timeout: 30_000, interval: 50 })
      // A program that ends on its own names the reason sooner than the wait does.
      await Promise.race([asked, program.then((early) => {
        throw new Error(`dsh ended before it asked the model, exit ${String(early.exitCode)}. stderr:\n${early.stderr}`)
      })])
      program.kill('SIGTERM')
      const { exitCode, signal, stdout, stderr } = await program

      expect({ exitCode, signal, stdout }).toEqual({ exitCode: 1, signal: undefined, stdout: '' })
      const [, sessionId] = /^dsh: stopped before the task was finished; the session is kept as (session-[0-9a-f-]+)\n$/.exec(stderr) ?? []
      expect(sessionId, stderr).toBeDefined()
      const kept = await readdir(join(home, 'sessions'), { recursive: true })
      expect(kept.filter(path => path.includes('session.jsonl')).map(path => path.split(sep).at(-2))).toEqual([sessionId])
    } finally {
      program.kill('SIGKILL')
      await server.close()
      await rm(cwd, { recursive: true, force: true })
    }
  }, LOADER_SMOKE_TEST_TIMEOUT_MS)
})
