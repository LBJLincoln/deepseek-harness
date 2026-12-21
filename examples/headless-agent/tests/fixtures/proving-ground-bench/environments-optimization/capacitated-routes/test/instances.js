/**
 * Instance generation, the incumbent heuristic and the feasibility and cost
 * checker for the capacitated-routes suite. Everything here is a pure function
 * of its arguments, so one seed always yields the same instances.
 */

/** Wall-clock limit for one run of `src/cli.js`, in milliseconds. */
export const TIME_LIMIT_MS = 10_000
/** The summed cost of the routes must be at most this fraction of the summed incumbent cost. */
export const RATIO = 0.92
/** Instances drawn from one seed. */
export const INSTANCE_COUNT = 5
/** Environment variable that replays a recorded seed. */
export const SEED_VARIABLE = 'CAPACITATED_ROUTES_SEED'

/** A seeded generator of floats in [0, 1): the splitmix32 mixing steps over a counter. */
export function makeRandom(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x9e3779b9) >>> 0
    let z = state
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b)
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35)
    return ((z ^ (z >>> 16)) >>> 0) / 4294967296
  }
}

function integerBetween(random, low, high) {
  return low + Math.floor(random() * (high - low + 1))
}

/**
 * One instance: 30 to 80 customers with distinct integer ids in 1..9999 listed
 * in shuffled order, integer coordinates in 0..100, integer demands in 1..20,
 * and a capacity near a quarter to an eighth of the total demand, never below
 * the largest demand. The total demand then exceeds twice the capacity, so at
 * least three routes are needed.
 */
export function generateInstance(random) {
  const count = integerBetween(random, 30, 80)
  const ids = new Set()
  while (ids.size < count) ids.add(integerBetween(random, 1, 9999))
  const customers = [...ids].map(id => ({
    id,
    x: integerBetween(random, 0, 100),
    y: integerBetween(random, 0, 100),
    demand: integerBetween(random, 1, 20),
  }))
  for (let index = customers.length - 1; index > 0; index -= 1) {
    const other = integerBetween(random, 0, index)
    ;[customers[index], customers[other]] = [customers[other], customers[index]]
  }
  const total = customers.reduce((sum, customer) => sum + customer.demand, 0)
  const largest = Math.max(...customers.map(customer => customer.demand))
  const capacity = Math.max(largest, Math.ceil(total / integerBetween(random, 4, 8)))
  return {
    capacity,
    depot: { x: integerBetween(random, 0, 100), y: integerBetween(random, 0, 100) },
    customers,
  }
}

/** The `INSTANCE_COUNT` instances a seed draws, in order. */
export function instancesFor(seed) {
  const random = makeRandom(seed)
  return Array.from({ length: INSTANCE_COUNT }, () => generateInstance(random))
}

/** Fewest routes any solution needs: total demand over capacity, rounded up. */
export function minimumRoutes(instance) {
  const total = instance.customers.reduce((sum, customer) => sum + customer.demand, 0)
  return Math.ceil(total / instance.capacity)
}

function squaredDistance(a, b) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2
}

/**
 * The incumbent: from the depot, repeatedly visit the nearest unvisited
 * customer whose demand fits the remaining capacity, ties by smaller id; when
 * none fits, return to the depot and start a new route.
 */
export function incumbentRoutes(instance) {
  const unvisited = new Set(instance.customers)
  const routes = []
  while (unvisited.size > 0) {
    const route = []
    let position = instance.depot
    let remaining = instance.capacity
    for (;;) {
      let best
      let bestDistance = Infinity
      for (const customer of unvisited) {
        if (customer.demand > remaining) continue
        const distance = squaredDistance(position, customer)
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
  return routes
}

/**
 * Why `output` is not a feasible answer for `instance`, or `undefined` when it
 * is: it must be an object whose `routes` is an array of arrays, every
 * customer id appears in exactly one route exactly once, no other id appears,
 * and no route's demand exceeds the capacity.
 */
export function infeasibility(instance, output) {
  if (output === null || typeof output !== 'object' || !Array.isArray(output.routes)) return 'output has no "routes" array'
  const demandById = new Map(instance.customers.map(customer => [customer.id, customer.demand]))
  const seen = new Set()
  for (const [index, route] of output.routes.entries()) {
    if (!Array.isArray(route)) return `route ${index} is not an array`
    let load = 0
    for (const id of route) {
      if (!demandById.has(id)) return `route ${index} names unknown id ${JSON.stringify(id)}`
      if (seen.has(id)) return `customer ${id} is served more than once`
      seen.add(id)
      load += demandById.get(id)
    }
    if (load > instance.capacity) return `route ${index} carries ${load} over capacity ${instance.capacity}`
  }
  if (seen.size < demandById.size) return `${demandById.size - seen.size} customer(s) are in no route`
  return undefined
}

/** Summed Euclidean length of every route: depot, its customers in order, depot. Empty routes cost nothing. */
export function routesCost(instance, routes) {
  const byId = new Map(instance.customers.map(customer => [customer.id, customer]))
  let total = 0
  for (const route of routes) {
    let position = instance.depot
    for (const id of route) {
      const customer = byId.get(id)
      total += Math.hypot(position.x - customer.x, position.y - customer.y)
      position = customer
    }
    total += Math.hypot(position.x - instance.depot.x, position.y - instance.depot.y)
  }
  return total
}
