/**
 * The one-shot app's command-line provider: it takes the task from the
 * positional argument or from `--task-file`, parses `--help`, then publishes
 * {@link HEADLESS_STARTUP_SERVICE}. The runner is an ordinary consumer whose
 * lazy config waits for that service.
 * @module @deepseek-ai/dsh-headless/startup
 */

import { readFileSync } from 'node:fs'
import { Command } from 'commander'
import type { Context } from '@deepseek-ai/cordis'
import { parseCmdline } from '@deepseek-ai/dsh-cmdline'

/** Stable Cordis plugin name. */
export const name = 'headless-startup'

/** Services required before the task can be resolved. */
export const inject = ['cmdlineArgs']

/** Service provided by this plugin and injected by the one-shot runner. */
export const HEADLESS_STARTUP_SERVICE = 'headlessStartup'

/** What the runner row reads from {@link HEADLESS_STARTUP_SERVICE}. */
export interface HeadlessStartupValues {
  /** The task text this invocation asked for. */
  task: string
}

/** The one-shot flag family, as commander parsed it. */
interface HeadlessOptions {
  taskFile?: string
}

/** The `--task-file` value that names standard input. */
const STANDARD_INPUT = '-'

/** The descriptor `--task-file -` reads to its end; tests substitute an opened file. */
export const internals: { stdin: number } = { stdin: 0 }

/**
 * This app's command: the task positional, its flag, its description, and its help text.
 * @returns a fresh program, so one process can parse more than once (tests).
 */
function headlessCommand(): Command {
  return new Command()
    .name('dsh --profile headless')
    .description('Answer one task, print the final assistant message, and exit.')
    .helpOption('-h, --help', 'show this help')
    .argument('[task...]', 'the task text; multiple words are joined by spaces')
    .option('--task-file <path>', 'read the task text from a file, or from standard input when <path> is -')
    .addHelpText('after', `
A task given as text is part of this process's command line. Use --task-file for
a long task, and whenever a command of the agent may search processes by name:
"pkill -f serve.mjs" also stops the dsh whose command line mentions serve.mjs.

Examples:
  dsh --profile headless "run the tests"           answer one task and exit
  dsh --profile headless --task-file brief.md      take the task from a file
  dsh --profile headless --task-file - < brief.md  take the task from standard input
`)
}

/**
 * Take the task from the one place this invocation names. No task, two tasks,
 * an unreadable file, and a blank text are usage errors.
 * @param program - the parsed command, which reports a usage error and exits.
 * @returns the task text, unchanged.
 */
function taskText(program: Command): string {
  const { taskFile } = program.opts<HeadlessOptions>()
  if (taskFile === undefined) {
    const task = program.args.join(' ')
    if (task.trim() === '') program.error('error: a task is required, for example: dsh --profile headless "run the tests"')
    return task
  }
  if (program.args.length > 0) program.error('error: give the task as text or with --task-file, not both')
  const [source, file] = taskFile === STANDARD_INPUT ? ['standard input', internals.stdin] : [JSON.stringify(taskFile), taskFile]
  let task: string
  try {
    task = readFileSync(file, 'utf8')
  } catch (error) {
    program.error(`error: cannot read the task from ${source}: ${(error as Error).message}`)
  }
  if (task.trim() === '') program.error(`error: no task text in ${source}`)
  return task
}

/**
 * Parse and provide the one-shot task as an ordinary Cordis service. The
 * command's action publishes the task; an invocation without exactly one
 * usable task is a usage error, so on rejection (and on `--help`) nothing is
 * provided.
 * @param ctx - plugin context carrying the command line.
 */
export function apply(ctx: Context): void {
  const program = headlessCommand()
  program.action(() => {
    ctx.provide(HEADLESS_STARTUP_SERVICE, { task: taskText(program) } satisfies HeadlessStartupValues)
  })
  parseCmdline(ctx, program)
}
