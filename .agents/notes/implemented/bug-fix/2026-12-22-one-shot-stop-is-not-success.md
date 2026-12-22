# Agent Note: A stopped one-shot run does not look like a finished one

Status: implemented

English | [中文](2026-12-22-one-shot-stop-is-not-success.zh.md)

## Problem

On 22 December a build round ran the one-shot program with its whole brief as the positional task. The brief named `serve.mjs`, and the agent cleaned up its test servers with `pkill -f serve.mjs`. The command line of the harness held the same text, so the harness received SIGTERM too. It ended after 4.8 minutes with exit code 0 and an empty answer. Nobody was told, and 80 minutes of work were lost.

Two defects met. The positional argument was the only way to give a task, so the text always sat where a search for processes by name looks. And a stopped run looked like a success: the launcher exits 0 on SIGTERM because it cannot know whether the app considered its work complete, while the run, whose turn the disposal had cancelled, went on to its ordinary end, printed an empty line as its answer, and requested exit 1 from a launcher that ignored it.

## Decision

**A task can stay off the command line.** [`dsh-headless`](../../../../packages/bundle/headless/README.md#the-task) takes the task from the positional argument or from `--task-file <path>`, where `-` is standard input. An invocation gives exactly one. The text reaches the agent unchanged; only the test for an empty text trims it. The help text and the README name both reasons for the flag: a long task, and commands of the agent that may search processes by name.

**A run reports one end.** The [runner](../../../../packages/bundle/headless/README.md#a-stopped-run) records when it hands its outcome to the launcher. Disposed before that, it writes one line to stderr and requests exit 1. What the stopped run still reaches afterwards is dropped: an empty or unfinished answer, or the failure that the disposal itself causes. The line says whether the agent had the task, and it names the session only once `ctx.sessions.flush` has confirmed the log, because its reader will look for that log.

**The app's code replaces the launcher's 0.** The runner makes its request through `ctx.appExit`, as every app does. While a signal disposes the tree, `createProcessShutdown` takes a failing code from that request in place of a 0 and leaves the 130 of a SIGINT alone. A surface that requests nothing exits 0 on SIGTERM. A second signal forces the exit at once, and a second SIGTERM keeps a failing code already on record, also that of a run which had failed by itself and was still being disposed.

The runner hears of a stop within milliseconds, in the same turn of the event loop, so neither a second signal nor a plugin that is slow to start or to stop ends the process first. Its row injects `headlessStartup`, the provider of that service injects `cmdlineArgs`, and disposal withdraws this launcher value at once.

## Alternatives considered

**Record `process.exitCode` in the runner.** Node keeps a code there, and the launcher could read it after a signal. It is state of the whole process, which any plugin and any embedding host shares. `ctx.appExit` already is the one place where an app states its exit code.

**Declare one-shot apps to the launcher.** The launcher once chose 143 by the id of the runner's row, and that knowledge [was removed](../architecture/2026-08-11-cmdline-seam-trim.md). A flag in the bundle manifest would state that a run can be unfinished, not whether this one is: a SIGTERM during the disposal of a finished run would report a failure.

**A signal handler in the runner.** It would race the launcher's handler for the exit code and would miss every disposal that no signal started.

**Exit 143.** A reloaded service or a plugin that fails to start disposes the runner as well, and the runner cannot tell these from a signal. 1 already means that a run has no completed outcome.

**Overwrite the command line through `process.title`.** On Linux this replaces the text that `pkill -f` compares. It protects the `dsh` process alone, not a `pnpm`, a `timeout`, or a shell in front of it with the same text, and an operator could no longer tell two runs apart.

**Read standard input without blocking.** Commander runs an action synchronously, and `parseCmdline` [relies on that](../simplification/2026-08-11-cmdline-program-action.md); an asynchronous read would change the helper for every app. A file, a redirect, and a pipe that ends are read at once.

## Consequences

A supervisor that stops an unfinished one-shot run with SIGTERM sees exit 1 and one line where it saw exit 0 and silence, and a script that counts such a stop as normal has to allow for it. Web and terminal surfaces exit as before. The positional argument remains the short form, so a caller with a long task has to choose `--task-file`; in this repository only tests start the program, with short fixed tasks. Each run flushes its session once more, directly after the task is submitted.

Two gaps remain. While `--task-file -` waits for the end of standard input, Node runs no signal handler. And a SIGTERM that arrives after the launcher has installed its handlers and before it has loaded the app's plugins, about 50 ms, exits 0 without a line; nothing was started by then.

## Verification

- `packages/bundle/headless/tests/startup.spec.ts` pins the unchanged text from a file and from standard input, and one line for each usage error.
- `packages/bundle/headless/tests/headless.spec.ts` pins the report of a run disposed before and after the agent had the task, with and without durable storage, and that an answer reached afterwards is dropped.
- `apps/cli/tests/process-shutdown.spec.ts` pins which code ends the process: after disposal, at the five-second bound, and on a second signal.
- `apps/cli/tests/headless-stop.e2e.ts` starts the real program with its task on standard input and a model stand-in that never answers, sends SIGTERM, and requires exit 1, an empty stdout, the one line, and the named session on disk.
- The headless snapshot `stop.stderr.expected.txt` pins the line of the assembled program for a task from a file, and the scenario compares the text in the session log with that file.
- SIGTERMs sent every 5 to 20 ms over the start of the built program found the gap above and no other.
