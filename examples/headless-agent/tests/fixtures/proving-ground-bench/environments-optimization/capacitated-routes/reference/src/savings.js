/**
 * Savings construction: every customer starts on its own route, and customer
 * pairs are taken in descending order of the distance saved by serving them
 * back to back (depot-i + depot-j - i-j). A pair joins two different routes
 * when both customers are route ends and the joint load fits the capacity.
 * Ties between equal savings go to the smaller ids, so the result is a pure
 * function of the instance.
 */
export function solve(instance) {
  const { capacity, depot, customers } = instance
  const fromDepot = new Map(customers.map(customer => [customer.id, Math.hypot(customer.x - depot.x, customer.y - depot.y)]))
  const pairs = []
  for (let a = 0; a < customers.length; a += 1) {
    for (let b = a + 1; b < customers.length; b += 1) {
      const [i, j] = customers[a].id < customers[b].id ? [customers[a], customers[b]] : [customers[b], customers[a]]
      const between = Math.hypot(i.x - j.x, i.y - j.y)
      pairs.push({ i: i.id, j: j.id, saving: fromDepot.get(i.id) + fromDepot.get(j.id) - between })
    }
  }
  pairs.sort((p, q) => q.saving - p.saving || p.i - q.i || p.j - q.j)

  const routeOf = new Map()
  for (const customer of customers) routeOf.set(customer.id, { ids: [customer.id], load: customer.demand })
  for (const { i, j } of pairs) {
    const left = routeOf.get(i)
    const right = routeOf.get(j)
    if (left === right || left.load + right.load > capacity) continue
    const leftEnds = left.ids[0] === i || left.ids[left.ids.length - 1] === i
    const rightEnds = right.ids[0] === j || right.ids[right.ids.length - 1] === j
    if (!leftEnds || !rightEnds) continue
    if (left.ids[left.ids.length - 1] !== i) left.ids.reverse()
    if (right.ids[0] !== j) right.ids.reverse()
    left.ids.push(...right.ids)
    left.load += right.load
    for (const id of right.ids) routeOf.set(id, left)
  }
  return [...new Set(routeOf.values())].map(route => route.ids)
}
