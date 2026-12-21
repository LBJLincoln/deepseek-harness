// Known-bad control: the reference construction with the last customer in input order left out, so one id is in no route.
import { readFileSync } from 'node:fs'

import { solve } from './savings.js'

const instance = JSON.parse(readFileSync(0, 'utf8'))
const kept = { ...instance, customers: instance.customers.slice(0, -1) }
process.stdout.write(`${JSON.stringify({ routes: solve(kept) })}\n`)
