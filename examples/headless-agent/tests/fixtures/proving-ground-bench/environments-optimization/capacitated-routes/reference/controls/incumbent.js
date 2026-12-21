// Known-bad control: the incumbent heuristic itself, feasible and in time, so only the ratio rejects it.
import { readFileSync } from 'node:fs'

const { capacity, depot, customers } = JSON.parse(readFileSync(0, 'utf8'))
const unvisited = new Set(customers)
const routes = []
while (unvisited.size > 0) {
  const route = []
  let position = depot
  let remaining = capacity
  for (;;) {
    let best
    let bestDistance = Infinity
    for (const customer of unvisited) {
      if (customer.demand > remaining) continue
      const distance = (position.x - customer.x) ** 2 + (position.y - customer.y) ** 2
      if (distance < bestDistance || (distance === bestDistance && customer.id < best.id)) {
        best = customer
        bestDistance = distance
      }
    }
    if (best === undefined) break
    route.push(best.id)
    unvisited.delete(best)
    remaining -= best.demand
    position = best
  }
  routes.push(route)
}
process.stdout.write(`${JSON.stringify({ routes })}\n`)
