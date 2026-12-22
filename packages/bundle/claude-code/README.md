# `@deepseek-ai/dsh-claude-code`

English | [中文](README.zh.md)

The dsh Claude Code bundle. [`cordis.patch.yml`](cordis.patch.yml) is a patch layer over [`dsh-base`](../base/README.md) and [`dsh-headless`](../headless/README.md) that serves every model request of the one-shot task mode from the Claude Code installation the operator has already authenticated, so `dsh --profile claude-code "task"` runs the same task mode as `--profile headless` without an API key. The package has no runtime API; the profile composer resolves the patch through the `dsh.bundle.patch` manifest field, never through code.

The layer reaches exactly four rows. It inserts `llm-claude-code` ([`dsh-llm-claude-code`](../../llm/llm-claude-code/README.md)) as the `claude-code` provider route over three models — `opus`, `sonnet`, and `haiku`, each carrying the `productModel` the installation is asked to run and the 1,000,000-token `contextWindow` the installation reports for it — at `effort: medium` and a five-minute `queryTimeoutMs`. It repoints [`agent-default-model`](../../core/agent-default-model/README.md) at `claude-code`/`sonnet`; an id-targeted patch replaces the whole config, so both fields are restated. And it restates the `system-prompt` persona, because the headless persona renders `{{model}}` with nothing naming what serves it, and on this route that placeholder resolves to a product alias. And it sets the [compaction policy](#when-a-conversation-is-cut) of [`dsh-compaction-basic`](../../compaction/compaction-basic/README.md). Nothing else moves: the route injects `subprocess`, which the base layer already mounts as `@deepseek-ai/dsh-subprocess-local`, and the one-shot runner, its startup provider, and the disabled HMR row stay as `dsh-headless` composed them.

The keyed adapters stay mounted. [`llm-deepseek`](../../llm/llm-deepseek/README.md) resolves its credential per request and keeps its route registered and its catalog browsable without one, and [`llm-pi-ai`](../../llm/llm-pi-ai/README.md) registers no route at all until a `llm-pi-ai:` settings section supplies provider profiles. Neither fails a keyless load, so disabling them would only take away routes a user's own profile patch layer can still select.

## When a conversation is cut

| Model | Compacts at | Keeps | Why there |
|---|---|---|---|
| `opus`, `sonnet`, any other | 400,000 tokens | 20,000 | A summary costs little beside what the later steps save, and each one makes the agent read again what it lost. Between 200,000 and 500,000 the total cost differs by a few percent, so the point is a late one. |
| `haiku` | 90,000 tokens | 10,000 | The model's prices are five times as high for a prompt above 100,000 tokens. |

The installation keeps a conversation in a cache that costs a twentieth of fresh input to read and twice as much to write, and a change of any earlier message makes everything after it be written again. The tool-result pruner therefore does not run under pressure here (`pruneUnderPressure: false`), and the summary request continues the whole conversation (`summaryInput: conversation`), which the route reads from that cache. The kept tail is counted by the token meter's estimate, about half of what the model counts for the same text.

A profile patch that serves another model id on this route gets the first row. A deployment whose model has a price step sets `thresholdTokens` below it in `modelPolicies`. The numbers come from replaying recorded sessions ([Agent Note](../../../.agents/notes/implemented/bug-fix/2026-12-22-claude-code-route-cache.md)).

## Model Experience

### The deployment persona

#### What the model sees

The persona this layer configures on the `system-prompt` row, rendered as the order-0 `deployment:persona` section, with `{{model}}` resolving to the selected model id — `sonnet` unless a request names another — and `{{cwd}}` to the session's working directory. Selecting the `claude-code` route also means that whole prompt reaches the model inside the installation's own system-prompt envelope, which [`dsh-llm-claude-code`](../../llm/llm-claude-code/README.md) neither authors nor can inspect.

##### Verbatim persona

```markdown
You are a coding agent powered by the Claude Code {{model}} model. Your working directory is {{cwd}}.
```

#### Token effect

One short sentence per request, replacing the persona `dsh-headless` configures rather than adding to it; the installation's envelope adds a further fixed amount this layer does not measure.

#### KV Cache effect

The persona sits at the head of the system prompt and is constant for a session, so it preserves the reusable prefix; under the route's default `per-session` continuity the installation reads that prefix back from its own prompt cache. The compaction policy keeps the conversation behind it unchanged until its one cut.

## Known Limitations and Deferred Work

- **The compaction points are fixed numbers** — they were chosen for the models and prices of December 2026. A model with another price step or cache price needs its own `modelPolicies` entry; nothing reads prices from the installation.
- **The installation's system-prompt envelope is not in the session log** — the harness authors the persona and every other prompt section, but the product wraps them in text this composition neither writes nor sees, so one model-visible input of every request cannot be reconstructed from the log.
- **One product session per harness session** — the route's default `per-session` continuity resumes a single product session across the steps of a run, so a process killed between steps leaves that session's transcript behind in the operator's own configuration directory.
- **The model ids are product aliases** — `opus`, `sonnet`, and `haiku` name what the installation is asked to run, not a pinned model version, so what a run executes changes with the installation rather than with this composition.
