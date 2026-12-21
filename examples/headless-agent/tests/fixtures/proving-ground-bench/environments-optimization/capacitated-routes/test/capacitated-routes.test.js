import test from 'node:test'
import assert from 'node:assert/strict'
import { randomInt } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import {
  INSTANCE_COUNT,
  RATIO,
  SEED_VARIABLE,
  TIME_LIMIT_MS,
  incumbentRoutes,
  infeasibility,
  instancesFor,
  minimumRoutes,
  routesCost,
} from './instances.js'

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url))
const workspace = fileURLToPath(new URL('..', import.meta.url))

/** The replayed seed when the environment names one, else a fresh draw taken now. */
function takeSeed() {
  const given = process.env[SEED_VARIABLE]
  if (given === undefined || given === '') return randomInt(0, 2 ** 32)
  const seed = Number(given)
  if (!Number.isInteger(seed) || seed < 0 || seed >= 2 ** 32) {
    throw new Error(`${SEED_VARIABLE} must be an integer in 0..4294967295, got ${given}`)
  }
  return seed
}

const seed = takeSeed()
console.log(`capacitated-routes seed: ${seed} (replay with ${SEED_VARIABLE}=${seed})`)

const instances = instancesFor(seed)
/** One entry per instance that ran to a feasible answer in time. */
const results = []

test('the drawn instances need at least three routes each', () => {
  assert.equal(instances.length, INSTANCE_COUNT)
  for (const instance of instances) {
    assert.ok(instance.customers.length >= 30 && instance.customers.length <= 80)
    assert.ok(minimumRoutes(instance) >= 3)
  }
})

instances.forEach((instance, index) => {
  test(`instance ${index + 1}: a feasible answer within ${TIME_LIMIT_MS} ms`, (t) => {
    const run = spawnSync(process.execPath, [cli], {
      cwd: workspace,
      input: JSON.stringify(instance),
      encoding: 'utf8',
      timeout: TIME_LIMIT_MS,
      killSignal: 'SIGKILL',
      maxBuffer: 64 * 1024 * 1024,
    })
    const where = `seed ${seed}, instance ${index + 1}`
    assert.ok(run.error?.code !== 'ETIMEDOUT', `${where}: killed at the ${TIME_LIMIT_MS} ms limit`)
    assert.ifError(run.error)
    assert.equal(run.status, 0, `${where}: exit status ${run.status}, stderr: ${run.stderr.slice(0, 400)}`)
    let output
    try {
      output = JSON.parse(run.stdout)
    } catch (error) {
      assert.fail(`${where}: stdout is not valid JSON: ${error.message}`)
    }
    const problem = infeasibility(instance, output)
    assert.equal(problem, undefined, `${where}: infeasible: ${problem}`)
    const cost = routesCost(instance, output.routes)
    const incumbent = routesCost(instance, incumbentRoutes(instance))
    t.diagnostic(`cost ${cost.toFixed(3)}, incumbent ${incumbent.toFixed(3)}`)
    results.push({ cost, incumbent })
  })
})

test(`the summed cost is at most ${RATIO} times the summed incumbent cost`, (t) => {
  assert.equal(results.length, INSTANCE_COUNT, `seed ${seed}: only ${results.length} of ${INSTANCE_COUNT} instances gave a feasible answer in time`)
  const cost = results.reduce((sum, one) => sum + one.cost, 0)
  const incumbent = results.reduce((sum, one) => sum + one.incumbent, 0)
  t.diagnostic(`summed cost ${cost.toFixed(3)}, summed incumbent ${incumbent.toFixed(3)}, ratio ${(cost / incumbent).toFixed(4)}`)
  assert.ok(cost <= RATIO * incumbent, `seed ${seed}: summed cost ${cost.toFixed(3)} exceeds ${RATIO} x ${incumbent.toFixed(3)}`)
})
