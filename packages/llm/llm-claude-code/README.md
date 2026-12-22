# @deepseek-ai/dsh-llm-claude-code

English | [中文](README.zh.md)

Serves the harness LLM seam from a Claude Code installation the operator has already authenticated, so a host with no API key can still run every harness role — implementer agents, validators, judges, program departments, workflow workers, in-process subagents — on that subscription.

Every `generate()` on this route is one query to that installation through the official Agent SDK. The harness system prompt becomes the query's system prompt, the conversation becomes the query's prompt with its pictures in place, and the harness tools become native tools of an in-process MCP server the query mounts — so the model plans with the tool machinery it was trained on. The reply's text and tool calls become the seam's `StreamChunk` protocol. The product runs no tool of its own and reads no workspace, so every tool call returns to the harness agent loop and executes under the harness's own tools, session log, read barrier, budget policy, and approvals.

By default the steps of one harness session share one product session: each step resumes it with the newest turn alone, so the installation reads the conversation prefix from its prompt cache instead of being sent it again. The harness still owns the loop — one `generate()` is still one model response, and the harness still runs every tool call.

The package root exposes the Cordis plugin contract, `ClaudeCodeAdapter`, and the request/response helpers those two use; the SDK is a runtime dependency of this package, not of the seam, and so is `sharp`, which scales pictures.

## Config

```yaml
- id: llm-claude-code
  name: '@deepseek-ai/dsh-llm-claude-code'
  config:
    provider: claude-code    # required; the route registered on ctx.llm
    displayName: Claude Code # optional; the route name when omitted
    models:                  # required; a request naming any other model fails with UNKNOWN_MODEL
      - id: default          # the id harness requests select
        name: Claude Code default
        contextWindow: 1000000 # optional; counts until the installation reports one with an answer
      # productModel names what the installation is asked to run; omit it and
      # the installation runs whatever it is configured to run.
      - id: fast
        productModel: <a model id this installation accepts>
    env:                     # optional; explicit entries over the scrubbed parent environment
      CLAUDE_AGENT_SDK_CLIENT_APP: deepseek-harness/1
    effort: high             # optional; low | medium | high | xhigh | max
    thinking:                # optional; adaptive | enabled (with budgetTokens) | disabled
      type: adaptive
    queryTimeoutMs: 300000   # optional; maximum idle interval between messages of one query
    disposeGraceMs: 3000     # optional; CLI process-tree termination grace
    sessionContinuity: per-session  # optional; per-session | per-query
    resumableSessionLimit: 64       # optional; product sessions kept resumable at once
    retryPolicy:             # optional; omission uses bounded normal defaults
      mode: normal
```

`provider` is required and has no default: the route name is the composition's statement of which seam key this installation answers on, and two installations configured side by side must be able to name themselves differently.

`models` is required and has no default either. The harness cannot interrogate an installation for the models its subscription entitles, so the catalog is operator configuration. `ctx.llm.listModels(provider)` returns these entries, `ctx.llm.resolveModelInfo(provider, id)` returns the exact entry with its [context window](#the-context-window-of-a-model), and — unlike the keyed adapters, whose catalogs are advisory — a request naming an unlisted model fails with `LlmError('UNKNOWN_MODEL')` before any query starts. Every entry declares `inputModalities: ['text', 'image']`, so [`read_image`](../../fs/tool-fs/README.md) and attached pictures work on this route. An entry's optional `productModel` is passed to the installation as the product's `model` option; omitting it leaves that option off, which is the configuration a deployment wants when the installation's own default is the intended model.

`effort` and `thinking` pass straight through to the query for every request on this route. They are route-level rather than per-request because this route publishes no reasoning efforts: a request that sets `GenerateOptions.reasoningEffort` fails with `UNSUPPORTED_REASONING_EFFORT` at the seam.

`queryTimeoutMs` bounds the gap between messages of one query, not the answer's duration. The query asks for partial assistant events, which arrive while the installation is still working, so the watchdog rearms on evidence of progress and only expires on a silent installation. Expiry throws `LlmError('TIMEOUT')`; an earlier caller abort throws `ABORTED`.

`sessionContinuity` chooses what a step sends. Under `per-session`, the default, the steps of one harness session share one product session and each step sends only the turn that session does not yet hold, so the installation reads the prefix from its prompt cache. Under `per-query` each step sends the whole conversation to a query of its own, which persists nothing and reads nothing back; a ten-step probe measured 114,439 cache-write tokens and no cache read that way, against 14,606 written and 69,212 read when resuming. Take `per-query` when an installation's resume misbehaves, or when writing a transcript to the operator's configuration directory is unacceptable.

`resumableSessionLimit` bounds how many product sessions the route keeps resumable at once. It is a cleanup policy as much as a memory bound: evicting the least recently used one deletes its transcript, which is what a harness process whose sessions never end relies on. The default of 64 leaves room for several concurrent runs of the widest fan-out a current consumer has — the Proving Ground bench's 18 cells.

## How a request is rendered

The rendering is a pure function of the request the seam hands over, and that request is itself derived from the session log, so everything this package sends is reconstructable from the log. Four things enter the query:

- **The system prompt.** `GenerateOptions.system` becomes the query's custom system prompt, replacing the product's own preset rather than appending to it. A request with no system prompt sends an empty one, which still replaces the preset.
- **The prompt text.** One reading-guide line, then the whole conversation in log order. Each element is framed by tags prefixed `dsh-`: `<dsh-user>`, `<dsh-assistant>` with a nested `<dsh-tool-call id name>` per requested call, `<dsh-tool-result id status>` per result, and `<dsh-system>` for a system message that arrived inside the conversation. Attribute values are escaped; when any rendered content itself contains the prefix, the whole rendering moves to the first free numbered prefix (`dsh2-`, `dsh3-`, …), so no message can be read as framing.
- **The pictures.** A picture in a message or in a tool result stands at its place: the text is cut there, and the query sends one user message whose content holds the framed text and the pictures in turn, each picture as a base64 block. The log and the rendering hold only the picture's [attachment reference](../../attachment/attachment/README.md). The route reads the bytes from `ctx.attachments` right before the query, and only for the messages the query sends, and [scales](#pictures-beyond-the-model-apis-limits) a picture that the model would not read at its own size. A prompt without pictures is one string.
- **The tools.** `GenerateOptions.tools` become the tools of an in-process MCP server named `dsh`, served through the low-level MCP handlers so each harness description and JSON Schema reaches the model verbatim — the same bytes `request/header` recorded. The query mounts that server and allows exactly the names it serves, qualified `mcp__dsh__<tool>`. A request that offers no tools builds no server and allows nothing.

That server executes nothing. Its handler answers every call with one fixed sentence, because the product runs the call it just asked for before the query ends; the harness runs the real call afterwards, exactly as it does for every other provider. The product's own tools stay off (`tools: []`), as do filesystem settings (`strictMcpConfig: true`, `settingSources: []`), and the permission mode never prompts and denies anything not pre-approved. The harness cancellation signal drives the SDK's abort controller, and the SDK-spawned CLI is placed under `ctx.subprocess`, which owns its process tree and termination ladder.

Message text reaches the model as text. The product looks for `@` mentions in every message it is sent, replaces a path by the file's content and an agent's name by an instruction to start that agent, and runs a message that is a `/command`. A tool result or a file that merely contains such text would make it open a file the harness never read, the operator's sign-in file included. Every query therefore sets `CLAUDE_CODE_DISABLE_ATTACHMENTS=1`, which leaves mentions as they are, denies the product every file read (`permissions.deny: ['Read(//**)']`), and passes `--disable-slash-commands`. None of the three is configurable, and the environment entry is applied over `env`. A program that stands between this route and the installation must pass all three on.

The installation holds the conversation the log records, no less. On its own it summarizes a product session that nears a limit, which the operator's environment can lower; the model would then answer from less than the harness log says it was shown. Every query therefore sets `DISABLE_AUTO_COMPACT=1`, over `env` too. A conversation beyond the model's window is refused instead, which this route reports as `CONTEXT_WINDOW_EXCEEDED` and [compaction](../../compaction/compaction-basic/README.md) recovers from.

The query runs in the requesting harness session's working directory: `session.header.cwd`, the `meta.cwd` the session was created with, which the plugin reads from the session store through the request's `sessionId` (it injects `sessions` beside `llm` and `subprocess`). The installation's own envelope states that directory to the model as its working directory, so a program department in its own worktree is told that worktree, and the product session the query creates is filed under it. A request that names no session — a hand-built one-shot — and a session that recorded no directory run in the harness process's own directory. A request naming a session the store does not hold fails with `UNKNOWN_SESSION` before any query: the seam stamps session identity from a live session, so an unknown id is a caller error rather than a session without a directory.

The query's turn bound is one assistant message, which is what makes one `generate()` one model response. A reply that calls tools reaches that bound — the product answers, runs the offered call, and has no turn left — and the SDK reports it as `error_max_turns` carrying the reply. That is this route's normal terminal for a tool-calling answer, not a failure.

## How a step reaches the installation

A step under `per-query` sends the whole prompt above to a query that persists nothing. A step under `per-session` sends it only when no product session holds this conversation yet; otherwise it resumes the one that does and sends the framed elements after the product's own answer — the same tags, without the reading guide and without the `<{ns}-conversation>` wrapper, because the conversation they belong to is already open in that session.

Resuming is only correct while the product session holds exactly the conversation the harness log holds, and the route proves that per step. With each product session it records the directory it was created in, how many of the request's messages that session was sent, and a SHA-256 digest over everything it sent for them: the system prompt, the offered tool definitions, the model id, and those messages' framed elements with the references of their pictures. A reference's id is derived from the picture's bytes, so another picture at the same place moves the digest. The next step recomputes the digest from its own request and resumes only when its query runs in the directory the record names, the request grew past the record, carries the product's answer as the message right after it, carries no further assistant message the product did not write, and matches the digest. A moved directory, compaction, a spliced message, a changed system prompt or tool set, and a rewound retry each fail one of those and run a fresh query with a new product session. A request with no `sessionId` — a hand-built one-shot — has no conversation to continue and is always fresh.

A request with a purpose of its own, compaction or a session title, has a product session of its own. One that continues the conversation itself passes the same checks against the conversation's record, and then resumes the conversation's product session without adding its turn (`persistSession: false`): the installation reads the conversation from its cache, and the next step finds the session as the last one left it. A summary request does so when [`dsh-compaction-basic`](../../compaction/compaction-basic/README.md) runs with `summaryInput: conversation`; with the replaced range alone it writes that range into the cache a second time.

Which path a step took is on the answer: the finish chunk carries `{ continuity, productSessionId, fallback?, answeredBy, prefixUsage? }` as its adapter replay state, which the seam logs verbatim as an `assistant/chunk` and again on the assembled `assistant/message`. `fallback` names why a `per-session` route still ran fresh — `no-session-id`, `no-record`, `cwd-changed`, `history-rewound`, `answer-missing`, or `prefix-changed`. `answeredBy` is the model that wrote the answer, as the installation names it, where the message's own `model` is the catalog id. `prefixUsage` lists what the queries of a [step with many pictures](#a-step-with-many-pictures) used before its own.

Resuming needs `persistSession: true`, so the installation writes the product session's transcript under the operator's own configuration directory, filed by the directory the query ran in. The route deletes each transcript it created, from the directory its record names, when that record leaves the table: replaced after a mismatch, evicted past `resumableSessionLimit`, dropped after a step that delivered no answer, or released when the plugin unloads. Transcripts the route did not create are never touched, and a store that refuses a delete leaves one file behind rather than failing the step.

## A step with many pictures

The service stores each request up to a marker, which the installation sets on the last content block, and looks for the stored part backwards from the marker of the next request, [over at most 20 blocks](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) with the marked one included, so at most 19 new blocks may lie behind it. A picture takes three: itself, the text behind it, and a line the installation adds about it. A step with five pictures can therefore put the conversation out of reach, and all of it is written again. Measured on the service, the conversation was found in every request with up to 22 new blocks, and with 8 pictures in one step in 3 of 10; the route relies on the documented number.

The route counts the blocks since the stored part, the ones of the last answer included, and stores a message that reaches too far in stages: a query resumes the product session with the leading blocks of the message, up to a picture within reach, and is interrupted as soon as the model begins to answer. It is not kept, so the conversation does not hold it. The next stage finds that part, and so does the step's own query, which sends the whole message as always. Eight pictures take one such query, twenty take three. Each reads the conversation from the cache and pays for the few tokens the model writes before it stops. With stages the conversation was found in 10 of 10 requests, for 8 and for 20 pictures.

A stage that is not answered ends the storing, and the step goes on. The caller's cancellation ends both, and the product session stays resumable. A message without pictures is one block and never needs a stage.

## The context window of a model

Every result names the context window of the model that answered. The route uses that number for the catalog entry from the first answer on, in place of the configured `contextWindow`, and says so once per model in the process log when the two differ. The agent loop resolves the window for every step and logs a changed one in the session as [`request/context`](../../../docs/subsystems/session.md), which is what the context meter shows.

Several models answer for one entry when one of them [declined a request](#a-model-that-declines) and another went on with that session. The seam asks for the window of an entry without naming a session, so the smallest reported one counts for all of them: a session that could hold more is compacted earlier than its window demands, and none grows past its own.

The window says what fits. At how many tokens a conversation is compacted is a choice about cost and quality, which `thresholdTokens` of `dsh-compaction-basic` holds.

## Pictures beyond the model API's limits

A picture stays in the history, so one the model API refuses would fail every later step. [The attachment store](../../attachment/attachment-local/README.md) admits files up to 5 MiB and 40 million pixels and sets no limit per side. The model API takes [less than that](https://platform.claude.com/docs/en/build-with-claude/vision#request-limits): per picture 5 or 10 MB as base64, depending on the platform, and 8,000 pixels a side, and a lower limit per side in a request with more than 20 pictures. The model reads a picture in squares of 28 pixels, one token each, and at most 4,784 of them.

The route scales a picture to at most 2,000 pixels a side, the limit of a request with many pictures, and at most 4,784 squares, in the format it is stored in, and says so in a line behind it. The installed program would choose the same size. It states the size it chose in a line of its own behind the whole message, though, and does so in a query that is not kept too. The [stored beginning](#a-step-with-many-pictures) of a message would then end in such lines and not in a picture, and the conversation would be written again for every stage.

The route relies on the program for the rest:

- It encodes a picture heavier than 5 MB as base64 again.
- In a request with more pictures than the model takes, it replaces the oldest ones by a note.
- When the model API still refuses a picture, it asks again with a note in the picture's place.

These are observations of the program's requests, not promises of the pinned SDK. `tests/stand-in-model.e2e.ts` repeats the first and the last against the program that is installed, in a fresh and in a resumed query, and that it adds no line about a picture the route has scaled.

The program does not bring the whole request below the 32 MB that the model API takes for one request. Pictures can reach that weight long before the context window is full: about 47 of them do when the program has encoded them again, which leaves some 0.7 MB each as base64. Such a request fails as `CONTEXT_WINDOW_EXCEEDED`, like one with more pictures than the model API takes and like a conversation that is longer than the window, and [compaction](../../compaction/compaction-basic/README.md) answers all three by condensing the conversation.

## A model that declines

A model can decline a request. The product then has another model answer and keeps that one for the rest of its process, but every query of this route is a process of its own. The route keeps the change instead: when the product reports it, as a `model_refusal_fallback` message about the main conversation, the route appends [`request/model-switch`](../../../docs/subsystems/session.md#the-model-change-event-requestmodel-switch) to the requesting session's log, with the model that declined, the model that answers, and the product's words on why. Every later request of that session on that catalog id asks the new model directly, a compaction or title request included. The record is written when the report arrives rather than with the answer, so a retry after a failed answer asks the new model too, and a session resumed or forked from the log goes on with it, also when compaction has replaced the messages around the change. A second model that declines in turn is a second change.

Nothing else changes the model. An overloaded, rate-limited, or unavailable model is reported by other messages, and the next step asks it again. The route never repeats a declined request and never rewords one; it is the product that asks the declining model once more, with a note of its own, before it changes the model. A model that answers this second time stays the session's model, and nothing is recorded. A request that names no session has no log, so a change reported for one ends with its answer. A new session, or another catalog id, starts with its configured `productModel`.

A declined response is no part of the answer. A model can write text and complete tool calls before it declines, and the product publishes them as they arrive; the route drops the messages the product retracts and the response its note names as declined, so the agent loop runs the calls of the response that stands and no others.

## What comes back

The query's assistant messages become the chunk stream: their text blocks joined as one text block when non-empty, then one tool-call block per `tool_use` block in published order, then usage, then the finish (`tool-calls` when the reply called any, `stop` otherwise). One API message may arrive as several assistant messages, one per block, so both are read across the whole query. Thinking blocks are ignored. A call's name has the `mcp__dsh__` qualification stripped — a reply that used the bare harness name is accepted too — and its arguments are the API's parsed input re-serialized, the form the seam carries end to end. Call ids are minted per response as `<result uuid>-<position>`, so they are unique across the session and stable for the tool result that answers them. Token counts map straight across — the product already reports uncached input separately from cache reads and writes, which is the seam's own disjoint convention.

A reply that called a name this request did not offer is a provider failure, never a silent drop: `MALFORMED_RESPONSE`. A query whose assistant messages carried neither text nor a call is `EMPTY_RESPONSE`, which the default retry policy retries.

## Errors

`UNKNOWN_MODEL` for a model the catalog does not declare, `UNKNOWN_SESSION` for a request naming a harness session the session store does not hold, `UNSUPPORTED_CONTENT` for a picture in a composition without an attachment store or in a tool result nested in another one, the store's own `ATTACHMENT_*` code for a picture it cannot read, `ATTACHMENT_NOT_FOUND` when the object is missing, and `ATTACHMENT_READ_FAILED` for one that cannot be scaled, all before any query. The default retry policy repeats none of them, and a product session that holds the earlier messages stays resumable. `MISSING_EXECUTABLE` when the host has no `claude` on the subprocess seam's PATH. `TIMEOUT` and `ABORTED` for idle expiry and caller cancellation. `MALFORMED_RESPONSE` and `EMPTY_RESPONSE` for an unusable reply, and `STREAM_CLOSED` for a query that ended without publishing a result. `REFUSAL` for a result whose stop reason is `refusal`: the model declined and no other model took over, whatever it wrote before; the message carries the product's explanation, and the default retry policy does not repeat it. Any other result that carries no answer is classified from every code, terminal reason, stop reason, and message it reported: `CONTEXT_WINDOW_EXCEEDED` for a conversation refused for its size, known by the terminal reasons `blocking_limit`, `prompt_too_long`, and `image_error`, by the API status 413, by the words "Prompt is too long", or through the seam's shared classifier, then the installation's usage limit, then by result subtype — `MAX_TURNS` for a turn bound reached with no tool call, `QUOTA` for the budget bound, `MALFORMED_RESPONSE` for exhausted structured-output retries, `PRODUCT_ERROR` for a failure during execution, and, for a successful result the product itself marked failed, which carries an API failure of its own request, `RATE_LIMIT` when its `api_error_status` is 429 and `TRANSPORT` otherwise, both worth repeating and both carrying that status as the failure's `status` when the product reported one. A failure the SDK raises by throwing rather than by publishing a result becomes `TRANSPORT` with the rendered cause chain in its message; a throw that follows a published result is discarded, because the result is the query's account of itself — except when the harness stopped the query, where `TIMEOUT` and `ABORTED` outrank anything the product published.

### The installation's usage limit

A subscription's usage window — the five-hour session limit, the weekly limit — is a state of the installation, not of one request: once it is spent, every query on this route is refused until the window resets, minutes to hours later. The route classifies that refusal as the seam's `QUOTA`, which the default retry policy does not repeat, and carries the reset as `providerRetryAfterMs` when the product stated one. Two signals identify it, in this order. The structured one is the SDK's `rate_limit_event`: a query that published one with `status: 'rejected'` was refused by the window, and its `resetsAt` (unix seconds) is the reset. The recorded one is the notice the product writes into the result's text — a successful subtype with `is_error: true`, `terminal_reason: 'api_error'`, and `result: "You've hit your session limit · resets 8:20pm (UTC)"`, which is what the session logs of the run that hit the wall on 2026-09-27 hold and the only evidence they hold; the seam's shared `isQuotaExceededError` recognizes the product's notice family, and `quotaResetDelayMs` reads a reset stated as a UTC clock time. The same classification applies to a refusal the SDK raises by throwing, from its rendered chain. A 429 the product reports without either signal is a request-rate limit, `RATE_LIMIT`, which the policy repeats after its own delay. The failure's message keeps the product's own words, so the operator reads the notice and the reset the product stated; a scheduler reads the code and the delay ([the runner](../../improvement/environment-runner/README.md#a-route-limit-ends-the-run) ends a cell on it and [the fleet](../../improvement/fleet/README.md#a-route-limit-stops-the-route) stops the route).

## Model Experience

### The query prompt

#### What the model sees

The installation's model reads the harness system prompt verbatim as its system prompt — inside an envelope of the product's own that this package neither authors nor can inspect, a model-visible input that the session log does not reconstruct, though the working directory it states is the harness session's own, recorded in the session header — then the conversation, where `{ns}` below is the tag prefix (`dsh` unless content collides with it) and message text, call ids, and arguments come from the conversation. A fresh step delivers it as one prompt text carrying the reading guide and every element; a resumed step delivers the newest element alone into the transcript the product session already holds, plus the fixed sentence that session recorded as the previous call's tool result before the harness ran the real one — a constant of this package placed where the log's own tool calls put it, superseded by the real result that follows as this step's `<{ns}-tool-result>`. A picture stands between the lines around it as a native image block, and behind one that is not shown at its own size stands the line below. The product adds a line of its own about each picture, which the session log does not hold: the path of the copy it keeps while the product session is persisted. Beside the conversation the model sees the request's harness tools as native tools named `mcp__dsh__<tool>`, each carrying the harness description and JSON Schema unchanged, and asks for a call the way it asks for any tool: one API turn per step, no prompt protocol, and no JSON-string encoding of arguments to satisfy.

##### Verbatim guide

```markdown
Answer the last turn of the conversation below. Elements tagged `<{ns}-…>` are the harness's framing; everything between them is the conversation.
```

##### Line behind a scaled picture

```markdown
[The picture above has {width}x{height} px and is shown at {shown width}x{shown height}. Multiply its coordinates by {factor} for the original.]
```

#### Token effect

Input grows with history exactly as it does on a keyed route, plus the fixed framing tags and, on a fresh step, the one guide sentence. A resumed step sends only the newest turn's elements, so what this route transmits per step is the turn rather than the conversation; what the model reads is the same either way. Each picture adds the input tokens the model API counts for its size after scaling. The tool schemas are sent as native tool definitions on every request, as they are on a keyed route. The product's own envelope adds a further fixed amount this package does not measure.

#### KV Cache effect

Under `per-session` the conversation is a stable prefix the installation reads back, also in a step with many pictures and for a request that condenses all of it: a ten-step probe conversation reported 69,212 cache-read tokens against 14,606 written, where sending the whole conversation every step reported 114,439 written and none read. Every step that starts a fresh product session — the first of a conversation, and every fallback the `continuity` record names — writes its whole prefix again, and so does the answer of a model the session was just changed to, once, because each model has a cache of its own. Under `per-query` no step reuses a prefix at all. Cache reads and writes the product reports are passed through to the seam's usage unchanged in both modes.

### The reply

#### What the model sees

Nothing this package adds. The reply's text and tool calls become harness content blocks the agent loop logs and assembles, and the tool results the harness produces return in the next request's conversation as `<{ns}-tool-result>` elements.

#### Token effect

Generated tokens follow the route's configured effort and thinking policy; only the blocks the loop retains affect later input.

#### KV Cache effect

Retained response blocks append to the next request's conversation. Under `per-session` the product session already holds the answer it wrote, so that growth extends the reusable prefix rather than changing the prompt; under `per-query` it changes the next prompt and nothing is reused.

## Known Limitations and Deferred Work

- **Each step still pays a fresh process start** — resuming reuses the conversation, not the process. A probe that held one streaming query open across the same ten steps measured the same cache-read share with one process start instead of ten and about 26 percent less wall time, but a held query freezes the system prompt, the mounted tools, and the model at creation while `GenerateOptions` carries them per request ([Agent Note](../../../.agents/notes/proposed/architecture/2026-09-08-claude-code-route-session-continuity.md)).
- **A product session the harness process abandons outlives it** — the route deletes each transcript it created when the record leaves its table, but a process killed between steps leaves one transcript per live conversation in the operator's configuration directory. The route does not sweep that directory for orphans, because a transcript it did not create may be the operator's own work.
- **The product keeps a copy of every picture it is sent** — while a product session is persisted, the program writes its pictures below `claude-<uid>/` in the temporary directory. Deleting the transcript does not remove them, and the route does not either, because their place is the program's own business. `CLAUDE_CODE_TMPDIR` under `env` moves them to a directory the operator cleans.
- **More than 18 pictures in one step can lose the cached conversation** — the last text and the installation's lines behind them alone reach further than the service documents to look back, whatever is stored first. The service still found it in 10 of 10 requests with 20 pictures.
- **The first step after the model changed can lose the cached conversation when it has many pictures** — the program then puts a system line with the new model's name behind each query of that step, so a stored beginning ends in that line and the message does not begin like it.
- **The usage of a stage is on the step's replay state, not in its usage** — the step's usage measures the conversation, which the token meter reads as its size, so a sum over the usage of all answers leaves the stages out. So does the bill the program writes into the results of the later queries of that product session: only the result of the stage's own query holds it. For a conversation of 150,000 tokens a stage costs about as much as one more step without output.
- **A reported window is forgotten with the process** — a harness that resumes a long session decides about compaction with the configured number until the first answer, so the configuration has to hold the right one.
- **A picture the model API refuses costs one refused request in every later step** — the program asks with the picture first each time, and the answer begins with its notice that a picture was removed.
- **A model without image input is not detected** — every catalog entry declares pictures. An installation whose `env` points it at such a model gets them anyway.
- **A resumed conversation carries the queued-call sentence the harness log does not** — the product records the offered server's fixed answer as the previous call's tool result, so a resumed model reads it before the harness's real result. It is a constant inserted at positions the log's tool calls determine, not free text, but it is one model-visible string that is reconstructed from this package rather than read from the log.
- **The product's system-prompt envelope is not reconstructable from the session log** — the harness authors the system prompt, but the installation wraps it with text this package neither writes nor sees, so `request/header` records everything except that wrapper. The lines the product adds about pictures are missing from the log in the same way.
- **A product session keeps what a declined response left in it** — the part a model wrote before it declined and the product's note about it stay in the product session that later steps resume, so a resumed model reads text the harness log does not hold. The log records that the model changed and why, never the declined text.
- **Each harness session finds out for itself** — a subagent started by a session whose model changed has a log of its own and asks the configured model first; only a fork inherits the change.
- **An ACP client does not see a changed model** — [`dsh-headless`](../../bundle/headless/README.md) prints it on stderr and the [web conversation](../../client/runtime/README.md#model-retry-projection) shows it above the answer, but the ACP server sends committed assistant text only, so its user finds the change in the session log alone.
- **`maxTokens`, `temperature`, `topP`, `seed`, and `stop` are dropped** — the product's query options carry no equivalent, and the seam's contract is that an adapter whose wire has no equivalent drops the field.
- **No reasoning efforts are published** — `effort` and `thinking` are route-level configuration, so `agent/request` cannot vary reasoning per step the way it can on the keyed routes.
- **The product runs one offered call before the turn bound ends the query** — its handler executes nothing and returns a fixed sentence, but the product still spends the round trip, and a reply that requests several calls has them all answered that way before the query ends.
- **No settings-seam hot reload** — route facts resolve once at load, unlike the keyed adapters, which re-read a `ctx.settings` section per request. Adding it needs a settings namespace and the atomic route replacement the keyed adapters use.
