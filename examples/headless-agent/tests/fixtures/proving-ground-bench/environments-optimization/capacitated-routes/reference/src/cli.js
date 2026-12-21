import { readFileSync } from 'node:fs'

import { solve } from './savings.js'
import { improve } from './two-opt.js'

const instance = JSON.parse(readFileSync(0, 'utf8'))
process.stdout.write(`${JSON.stringify({ routes: improve(instance, solve(instance)) })}\n`)
