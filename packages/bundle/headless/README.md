# `@deepseek-ai/dsh-headless`

English | [中文](README.zh.md)

The dsh one-shot bundle. [`cordis.patch.yml`](cordis.patch.yml) rides directly over [`dsh-base`](../base/README.md): it supplies the coding persona and tool mode, disables HMR, mounts Code Mode's worker as a core execution capability, and inserts this package's `headless-runner` plugin (config `{task}`, resolved from the injected `headlessStartup` provider). It mounts no Host, HTTP server, Web runtime, or browser plugin.

After the Loader settles, the runner reads the shared [`ctx.agentDefaultModel`](../../core/agent-default-model/README.md), creates one fresh persisted Agent through `ctx.agents`, submits the task as an ordinary user message, and waits for quiescence. It flushes the Session before folding the owned durable event interval, writes the last non-empty assistant text to stdout, and requests exit through the launcher-provided `ctx.appExit` host hook ([`dsh-cmdline`](../../boot/cmdline/README.md)) (final `turn/end` completed → 0, otherwise 1). A terminal `error` reason also writes its code and message to stderr. A [`request/model-switch`](../../../docs/subsystems/session.md#the-model-change-event-requestmodel-switch) in any session of the run writes one line to stderr when it happens, naming the model that declined, the one that answers from then on, and the provider's reason, because the answer on stdout does not say which model wrote it. Any other successful run keeps stderr empty. The process opens no listening port.

## The task

This app owns its command line. The ordinary `headless-startup` provider ([`src/startup.ts`](src/startup.ts)) injects `ctx.cmdlineArgs` ([`dsh-cmdline`](../../boot/cmdline/README.md)), takes the task from one of these places, prints the app's `--help`, and provides `headlessStartup`; the runner injects that service and reads its task from lazy config.

| Invocation | The task is |
|---|---|
| `dsh --profile headless "task"` | the positional argument; several words are joined by spaces |
| `dsh --profile headless --task-file <path>` | the content of that file, unchanged |
| `dsh --profile headless --task-file -` | standard input up to its end, unchanged |

No task, a task in both places, a file that cannot be read, and a text that is empty or only whitespace are usage errors: one line on stderr and exit 1, before the runner activates.

Use `--task-file` for a long task, and whenever a command of the agent may search processes by name. A positional task is part of the command line of the `dsh` process, which every process on the machine can search: `pkill -f serve.mjs`, meant for a test server, also stops the harness when its task mentions `serve.mjs`. The operating system limits the length of an argument as well (just under 128 KiB on common Linux systems).

## A stopped run

A run that is disposed before it handed over its outcome, by a signal for example, leaves stdout empty, writes one line to stderr, and requests exit 1. The launcher keeps that code for a SIGTERM, which otherwise exits 0; SIGINT reports 130 in either case.

| Line on stderr | When |
|---|---|
| `dsh: stopped before the task was started` | The agent did not have the task yet. |
| `dsh: stopped before the task was finished; the session is kept as <session id>` | The agent had the task. The line ends before the semicolon while storage has not confirmed the session log, and in a composition without durable storage. |

The id names the directory of the session log below `$DSH_HOME/sessions` ([layout](../../session/session-persistence-jsonl/README.md#on-disk-layout)).

## Model Experience

None, as the runner submits the task as an ordinary user message; prompts and tools belong to the base and headless bundle rows.

#### KV Cache effect

None; the runner adds nothing to the request prefix.

## Known Limitations and Deferred Work

- **One submitted task only** — the runner has no interactive follow-up surface; it waits through any work the Agent completes before returning to idle and prints the last non-empty assistant message in that interval.
- **`ctx.appExit` is launcher-owned** — booting the headless profile outside the `dsh` launcher fails loud at activation until the host provides the exit request.
- **`--task-file -` reads standard input to its end before anything else happens** — a signal that arrives meanwhile takes effect only then, so give it a file or a pipe that ends.
- **A stop in the first moments is silent** — until the launcher has loaded this app's plugins, no runner exists that could report it: a SIGTERM at that point exits 0 without a line, and nothing was started.
