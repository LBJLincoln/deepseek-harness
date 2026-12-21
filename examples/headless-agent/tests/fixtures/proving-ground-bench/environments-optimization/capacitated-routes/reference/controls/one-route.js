// Known-bad control: every customer on one route, which exceeds the capacity.
import { readFileSync } from 'node:fs'

const instance = JSON.parse(readFileSync(0, 'utf8'))
process.stdout.write(`${JSON.stringify({ routes: [instance.customers.map(customer => customer.id)] })}\n`)
