#!/usr/bin/env node
/**
 * Calibration of the suite's RATIO: for each seed in a range, the summed cost
 * of the reference (savings followed by two-opt) over the five instances
 * divided by the incumbent's. Prints the distribution of that quotient; RATIO
 * is chosen above its maximum with room to spare and at most 0.97.
 *
 *   node reference/calibrate.mjs [<first-seed> [<count>]]
 */
import { instancesFor, incumbentRoutes, infeasibility, routesCost } from '../test/instances.js'
import { solve } from './src/savings.js'
import { improve } from './src/two-opt.js'

const first = Number(process.argv[2] ?? 1)
const count = Number(process.argv[3] ?? 2000)
const quotients = []
for (let seed = first; seed < first + count; seed += 1) {
  let cost = 0
  let incumbent = 0
  for (const instance of instancesFor(seed)) {
    const routes = improve(instance, solve(instance))
    const problem = infeasibility(instance, { routes })
    if (problem !== undefined) throw new Error(`seed ${seed}: reference infeasible: ${problem}`)
    cost += routesCost(instance, routes)
    incumbent += routesCost(instance, incumbentRoutes(instance))
  }
  quotients.push(cost / incumbent)
}
quotients.sort((a, b) => a - b)
const at = fraction => quotients[Math.min(quotients.length - 1, Math.floor(fraction * quotients.length))].toFixed(4)
console.log(`seeds ${first}..${first + count - 1}: min ${at(0)} median ${at(0.5)} p99 ${at(0.99)} max ${at(1)}`)
