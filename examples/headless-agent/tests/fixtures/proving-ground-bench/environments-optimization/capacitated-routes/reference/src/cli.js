import { readFileSync } from 'node:fs'

import { solve } from './savings.js'

const instance = JSON.parse(readFileSync(0, 'utf8'))
process.stdout.write(`${JSON.stringify({ routes: solve(instance) })}\n`)
