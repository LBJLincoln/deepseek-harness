/**
 * In-route 2-opt: improves each route of a feasible solution by reversing a
 * segment of the route while that strictly shortens the route's Euclidean
 * cost, depot to depot. Routes keep their customer sets, so a feasible
 * solution stays feasible. The first improving reversal in index order is
 * taken until none remains, so the result is a pure function of the instance
 * and the routes; the input routes are not modified. A reversal counts as an
 * improvement only when it saves more than 1e-9, which keeps floating-point
 * noise from cycling.
 *
 * @param {{ depot: {x: number, y: number}, customers: Array<{id: number, x: number, y: number}> }} instance
 * @param {number[][]} routes Customer ids per route, in visiting order.
 * @returns {number[][]} The improved routes, in the order given.
 */
export function improve(instance, routes) {
  const { depot, customers } = instance
  const byId = new Map(customers.map(customer => [customer.id, customer]))
  return routes.map((route) => {
    const path = [depot, ...route.map(id => byId.get(id)), depot]
    const ids = [...route]
    const edge = (a, b) => Math.hypot(path[a].x - path[b].x, path[a].y - path[b].y)
    let improved = true
    while (improved) {
      improved = false
      for (let i = 1; i < path.length - 2 && !improved; i += 1) {
        for (let j = i + 1; j < path.length - 1; j += 1) {
          const saving = edge(i - 1, i) + edge(j, j + 1) - edge(i - 1, j) - edge(i, j + 1)
          if (saving <= 1e-9) continue
          path.splice(i, j - i + 1, ...path.slice(i, j + 1).reverse())
          ids.splice(i - 1, j - i + 1, ...ids.slice(i - 1, j).reverse())
          improved = true
          break
        }
      }
    }
    return ids
  })
}
