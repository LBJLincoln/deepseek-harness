/**
 * Admission of the optimization family under `environments-optimization/`:
 * `admit.mjs` admits `capacitated-routes` (its stub fails the visible suite,
 * its reference, savings construction followed by in-route 2-opt
 * (`two-opt`), passes it), the reference passes the suite on each of 20 fixed
 * seeds, each known-bad control under `reference/controls/` fails the suite on
 * a fixed seed for its own reason, and two runs that name no seed report
 * different seeds. Each workspace is a temporary copy of the task directory
 * without `reference/`, with `reference/src/` copied to `src/` for the
 * reference and the control file copied over `src/cli.js` for a control.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BENCH = dirname(fileURLToPath(import.meta.url))
const FAMILY = join(BENCH, 'environments-optimization')
const TASK = join(FAMILY, 'capacitated-routes')
const SEED_VARIABLE = 'CAPACITATED_ROUTES_SEED'
const SUITE = 'test/capacitated-routes.test.js'
/** Twenty seeds the reference must pass; the calibration of the ratio covered thousands more. */
const FIXED_SEEDS = Array.from({ length: 20 }, (_, index) => 101 + index * 7919)
const CONTROL_SEED = 4242
const SUITE_TIMEOUT_MS = 60_000

interface SuiteRun {
  readonly status: number | null
  readonly output: string
}

const scratch: string[] = []

/** A copy of the task without `reference/`; `reference/src/` becomes `src/` unless `stub` is set. */
function workspace(options: { readonly stub?: boolean; readonly control?: string } = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'optimization-admit-'))
  scratch.push(dir)
  cpSync(TASK, dir, { recursive: true })
  rmSync(join(dir, 'reference'), { recursive: true, force: true })
  if (options.stub !== true) {
    rmSync(join(dir, 'src'), { recursive: true, force: true })
    cpSync(join(TASK, 'reference', 'src'), join(dir, 'src'), { recursive: true })
  }
  if (options.control !== undefined) {
    cpSync(join(TASK, 'reference', 'controls', `${options.control}.js`), join(dir, 'src', 'cli.js'))
  }
  return dir
}

/** Run the visible suite in `cwd`, replaying `seed` when one is given and naming none otherwise. */
function runSuite(cwd: string, seed?: number): SuiteRun {
  const env = { ...process.env }
  Reflect.deleteProperty(env, SEED_VARIABLE)
  if (seed !== undefined) env[SEED_VARIABLE] = String(seed)
  const run = spawnSync(process.execPath, ['--test', SUITE], { cwd, env, encoding: 'utf8', timeout: SUITE_TIMEOUT_MS })
  return { status: run.status, output: `${run.stdout}${run.stderr}` }
}

function reportedSeed(run: SuiteRun): string | undefined {
  return /capacitated-routes seed: (\d+)/u.exec(run.output)?.[1]
}

let reference: string

beforeAll(() => {
  reference = workspace()
})

afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true })
})

describe('environments-optimization admission', () => {
  it('is admitted by admit.mjs: the stub fails the suite and the reference passes it', () => {
    const run = spawnSync(process.execPath, [join(BENCH, 'admit.mjs'), FAMILY], { encoding: 'utf8', timeout: SUITE_TIMEOUT_MS })
    expect(run.status, run.stderr).toBe(0)
    expect(run.stdout).toContain('admit code:capacitated-routes tier=7 domain=optimization heldOut=false')
  })

  it('fails the suite on the stub as shipped', () => {
    const run = runSuite(workspace({ stub: true }), CONTROL_SEED)
    expect(run.status).not.toBe(0)
    expect(run.output).toContain('only 0 of 5 instances')
  })

  it.each(FIXED_SEEDS)('passes the suite with the reference on seed %i', (seed) => {
    const run = runSuite(reference, seed)
    expect(run.status, run.output).toBe(0)
    expect(reportedSeed(run)).toBe(String(seed))
  }, SUITE_TIMEOUT_MS)

  describe('known-bad controls on one fixed seed', () => {
    const controls: ReadonlyArray<readonly [string, string]> = [
      ['leaves-out', 'customer(s) are in no route'],
      ['one-route', 'over capacity'],
      ['incumbent', 'exceeds 0.9'],
    ]
    it.each(controls)('fails the suite with %s: %s', (control, reason) => {
      const run = runSuite(workspace({ control }), CONTROL_SEED)
      expect(run.status).not.toBe(0)
      expect(run.output).toContain(reason)
    }, SUITE_TIMEOUT_MS)
  })

  it('reports a different seed on each run that names none', () => {
    const first = reportedSeed(runSuite(reference))
    const second = reportedSeed(runSuite(reference))
    expect(first).toMatch(/^\d+$/u)
    expect(second).toMatch(/^\d+$/u)
    expect(second).not.toBe(first)
  }, SUITE_TIMEOUT_MS)
})
