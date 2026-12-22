<!-- 英文源文件由 scripts/gen-persistence-catalog.ts 生成；本中文文件是通过双语配对维护的经评审对侧。
     更新时先运行 `pnpm run gen-persistence-catalog` 更新英文，再更新本文件并运行 `pnpm run verify-translation-pairing --write docs/persistence-catalog.md` 重新记录配对。 -->

# 会话持久化事件目录

[English](persistence-catalog.md) | 中文

会话持久事件日志中可能出现的所有事件类型：完整持久化的 `SessionEvent` 信封，以及可通过合并扩展的 `SessionEventMap` 中的每个成员，包括 `@deepseek-ai/dsh-session` 所属的词汇和本仓库中每个插件对 `@deepseek-ai/dsh-session/types` 的声明合并，并附有源 JSDoc、完整 payload 声明、surface 标记和声明位置。本文档是 [session.md](subsystems/session.md)（surface 排序与 `deriveMessages()` 投影）、[persistence.md](subsystems/persistence.md)（如何让日志持久化）和 [session.md](subsystems/session.md#cordis-surface) 中生成区域（实时总线接线；日志事件**不是** cordis 事件，它通过唯一的 `session/event` emit 到达监听器）的补充。

英文源文件根据源码生成（`scripts/gen-persistence-catalog.ts`），并由 `pnpm run verify-persistence-catalog`（`doc-sync`（文档同步门禁）的一部分）验证新鲜度；本中文文件作为经评审对侧通过双语配对维护。声明块保留源码声明和嵌套属性的 JSDoc，只移除其所在接口／模块带来的缩进，并使用 `ts persistence-catalog` 围栏（doc-typecheck 会跳过这些围栏，因为声明引用了其所属模块中的类型）。payload 中的类型名称会链接到记录该类型的页面。参见 [persistence-log-catalog Agent Note](../.agents/notes/archived/process/2026-07-04-persistence-log-catalog.md)。

以下信封声明组合了每个事件的 `type`、单调递增的 `seq`、以 epoch 毫秒表示的 `time`、`data`、可选的未知类型跳过标记 `ignorable`，以及条件字段 `surfaceOp`／`sourceEventSeqs`。**surface** 表示 `SurfaceEventType` 成员：它会生成一条 LLM（大语言模型）消息，并声明该事件如何加入 surface 列表。**log-only** 表示其他所有事件：这类记录可持久化、可回放，但不参与派生历史。每个 payload 均可进行 JSON 序列化（在 `Session.append` 处强制执行），整个格式固定为 `SESSION_FORMAT_VERSION = 0`：这是预发布格式，不暗示任何兼容性（参见[版本立场](subsystems/persistence.md)）。范围仅限本仓库中的包；下游插件可以继续合并其他事件类型，而这些类型按设计不属于本目录。

## 事件信封

```ts persistence-catalog
/** The appendable event-type keys of {@link SessionEventMap}, plugin-merged extensions included. */
export type SessionEventType = keyof SessionEventMap

/**
 * The subset of {@link SessionEventType} values whose events produce LLM
 * messages and are eligible to appear on the ordered surface. Only these
 * event types may carry {@link SurfaceOp} and {@link SessionEvent.sourceEventSeqs}.
 */
export type SurfaceEventType =
  | 'user/message'
  | 'assistant/message'
  | 'tool/result'

/**
 * How a session event entered the ordered surface. Only valid on
 * {@link SurfaceEventType} events.
 *
 * - `'append'`: added to the tail — normal path for user/assistant/tool
 *   messages.
 * - `{ op: 'replace', start, end }`: replaces surface nodes from `start`
 *   (inclusive) through `end` (inclusive) with this node. Both must exist as
 *   surface nodes in the current surface. `start === end` replaces a single
 *   node. The node's {@link SessionEvent.sourceEventSeqs} must include every
 *   shadowed surface node. Used by compaction; any surface-replacing producer
 *   may use it.
 */
export type SurfaceOp =
  | 'append'
  | { op: 'replace'; start: number; end: number }

/**
 * One immutable entry in the session log.
 *
 * A proper discriminated union over `type` (not independent `type`/`data`
 * unions), so `switch (event.type)` narrows `event.data` without casts.
 *
 * The {@link sourceEventSeqs} and {@link surfaceOp} fields are conditional:
 * they only exist on {@link SurfaceEventType} variants (`user/message`,
 * `assistant/message`, `tool/result`).
 * Non-surface events (boundary markers, chunks, usage, errors) never carry
 * surface metadata — the compiler enforces this at `Session.append()`
 * call sites.
 */
export type SessionEvent<T extends SessionEventType = SessionEventType> = {
  [K in SessionEventType]: {
    type: K
    /** Monotonic sequence number within the session. */
    seq: number
    /** Unix epoch milliseconds. */
    time: number
    data: SessionEventMap[K]
    /**
     * Marks an event a reader may safely skip when it does not recognize
     * `type`. Absent means required: a reader meeting an unrecognized type
     * without this marker MUST refuse to reconstruct the session instead of
     * silently dropping the event, because an unrecognized required event may
     * change how the rest of the log is interpreted. A writer sets `true` only
     * on purely informational records whose loss cannot affect reconstruction;
     * defaulting to required means a forgotten marker over-refuses (an
     * inconvenience) rather than silently resuming a gutted session.
     */
    ignorable?: true
  } & (K extends SurfaceEventType ? {
    /**
     * Seq numbers of earlier events that this event cites as sources
     * (e.g. the `assistant/chunk` seqs that built an `assistant/message`,
     * or the surface nodes shadowed by a compaction replace node). An
     * `assistant/message` may carry a present empty array for a known empty
     * provider stream; when the field is absent, the event does not record which
     * earlier events produced the message.
     */
    sourceEventSeqs?: number[]
    /** How this event entered the surface; absent for non-surface events. */
    surfaceOp?: SurfaceOp
  } : object)
}[T]
```

来源：[`packages/core/session/src/types.ts:363`](../packages/core/session/src/types.ts) · [`packages/core/session/src/types.ts:370`](../packages/core/session/src/types.ts) · [`packages/core/session/src/types.ts:399`](../packages/core/session/src/types.ts) · [`packages/core/session/src/types.ts:431`](../packages/core/session/src/types.ts)

## 事件

### `agent/*`

<a id="agentinboxspliced--log-only"></a>

#### `agent/inbox/spliced` — log-only

```ts persistence-catalog
/**
 * One normalized mutation of an agent's durable pending-message lists.
 * Live dispatch precedes projection mutation, so synchronous observers may
 * read the pre-splice inbox to recover the removed messages.
 */
'agent/inbox/spliced': {
  target: InboxTarget
  start: number
  removedCount?: number
  inserted: UserMessage[]
  outcome?: 'canceled'
}
```

来源：[`packages/core/agent/src/types.ts:19`](../packages/core/agent/src/types.ts)

### `agent-preset/*`

<a id="agent-presetselected--log-only"></a>

#### `agent-preset/selected` — log-only

```ts persistence-catalog
/**
 * The session's agent preset was chosen after creation, while the session
 * was still blank. Log-only: it records the composition later turns ran
 * under, so a resumed or forked session rebuilds the same one instead of
 * the header's creation-time value.
 */
'agent-preset/selected': { agentPreset: string }
```

来源：[`packages/preset/agent-presets/src/session.ts:26`](../packages/preset/agent-presets/src/session.ts)

### `approval/*`

<a id="approvalasked--log-only"></a>

#### `approval/asked` — log-only

```ts persistence-catalog
/**
 * An approval question was put to the answerer chain — log-only audit
 * (like `hook/*`; NOT a surface event, carries no `surfaceOp`). `id` pairs
 * it with the `approval/decided` that always follows; `toolName` is the
 * tool the question is about, `callId` the exact tool call when the asker
 * had one, `reason` the asker's human-readable explanation (e.g. a hook's
 * permission-decision reason), `argumentsSha256` the digest of the
 * arguments the asker handed the seam, absent when it handed none.
 */
'approval/asked': {
  id: ApprovalRequestId
  toolName: string
  callId?: CallId
  reason?: string
  argumentsSha256?: string
}
```

类型：[CallId](subsystems/core.md)

来源：[`packages/interaction/user-approval/src/index.ts:47`](../packages/interaction/user-approval/src/index.ts)

<a id="approvaldecided--log-only"></a>

#### `approval/decided` — log-only

```ts persistence-catalog
/**
 * The outcome of a prior `approval/asked` (same `id`) — log-only audit.
 * Exactly one per ask, appended when the outcome is known: a decision, a
 * cancellation, or the fail-closed `'unavailable'`. `decidedBy` names the
 * person or rule that reached the outcome, absent when nothing claimed it
 * (a withdrawn request, an unavailable answerer, an unattributed answer);
 * `argumentsSha256` repeats the digest of the ask, so a decision states
 * what it decided on without a reader joining two events.
 */
'approval/decided': {
  id: ApprovalRequestId
  outcome: ApprovalOutcome
  decidedBy?: ApprovalPrincipal
  argumentsSha256?: string
}
```

来源：[`packages/interaction/user-approval/src/index.ts:63`](../packages/interaction/user-approval/src/index.ts)

<a id="approvalpolicy--log-only"></a>

#### `approval/policy` — log-only

```ts persistence-catalog
/**
 * The session's approval policy was switched — log-only, durable,
 * replayable, never in the model transcript (the model learns the policy
 * from the runtime-context snapshot and live switch notices). The LAST
 * such event is the session's override ({@link effectiveApprovalPolicy}).
 * `source: 'delegation'` marks an override seeded into a child; an absent
 * source is a runtime switch.
 */
'approval/policy': {
  policy: ApprovalPolicy
  /** Marks an override seeded into a child at delegation. */
  source?: 'delegation'
}
```

来源：[`packages/interaction/user-approval/src/index.ts:77`](../packages/interaction/user-approval/src/index.ts)

### `assistant/*`

<a id="assistantchunk--log-only"></a>

#### `assistant/chunk` — log-only

```ts persistence-catalog
/** Raw stream chunk — token-level replay fidelity. */
'assistant/chunk': { turn: number; step: number; chunk: StreamChunk }
```

类型：[StreamChunk](subsystems/llm-streaming.md)

来源：[`packages/core/session/src/types.ts:283`](../packages/core/session/src/types.ts)

<a id="assistantmessage--surface"></a>

#### `assistant/message` — surface

```ts persistence-catalog
/**
 * Assembled assistant message for one step (derived history uses this).
 * Carries the step's `usage` when the adapter reported token accounting, so
 * the model output and its accounting travel together (there is no separate
 * usage record). `usage` is absent when the adapter reported none.
 */
'assistant/message': { turn: number; step: number; message: AssistantMessage; usage?: TokenUsage }
```

类型：[TokenUsage](subsystems/llm-streaming.md)

来源：[`packages/core/session/src/types.ts:290`](../packages/core/session/src/types.ts)

### `bridge/*`

<a id="bridgeassistant--log-only"></a>

#### `bridge/assistant` — log-only

```ts persistence-catalog
/**
 * One assistant message from the external model. Log-only, for the same
 * reason: the child session is the run's record, not its context.
 */
'bridge/assistant': BridgeAssistantData
```

来源：[`packages/subagent/subagent-claude-code/src/types.ts:78`](../packages/subagent/subagent-claude-code/src/types.ts)

<a id="bridgeend--log-only"></a>

#### `bridge/end` — log-only

```ts persistence-catalog
/** Closes one bridged run with its terminal reason. Log-only. */
'bridge/end': BridgeEndData
```

来源：[`packages/subagent/subagent-claude-code/src/types.ts:80`](../packages/subagent/subagent-claude-code/src/types.ts)

<a id="bridgestart--log-only"></a>

#### `bridge/start` — log-only

```ts persistence-catalog
/**
 * Opens one bridged external-agent run in the child harness session that
 * authorizes it. Log-only: `deriveMessages()` ignores it, so nothing here
 * re-enters a harness model's context.
 */
'bridge/start': BridgeStartData
```

来源：[`packages/subagent/subagent-claude-code/src/types.ts:73`](../packages/subagent/subagent-claude-code/src/types.ts)

### `budget/*`

<a id="budgetbreach--log-only"></a>

#### `budget/breach` — log-only

```ts persistence-catalog
/**
 * One budget stopped the step that was about to make a model request: the
 * cap that tripped, the spend measured from the events preceding this one,
 * the ceiling that spend exceeded, and the `scope` that ceiling belongs to.
 * The step is rejected after this event, so the record is the only durable
 * explanation for a turn that ends without a model call.
 *
 * A `session` breach — the scope a payload stating none carries — is the
 * deployment's own caps, and it blocks the session's goal. An `attempt`
 * breach is the share of those caps the work in flight was bounded to, so
 * it ends that work alone and the session continues under caps it has not
 * spent.
 */
'budget/breach': BudgetBreach
```

来源：[`packages/guard/budget-policy/src/types.ts:187`](../packages/guard/budget-policy/src/types.ts)

<a id="budgetcaps--log-only"></a>

#### `budget/caps` — log-only

```ts persistence-catalog
/**
 * Ceilings this one session runs under, recorded by whoever created it for
 * a narrower purpose than the deployment's own configuration. The caps the
 * policy enforces are the configured caps tightened by the latest record in
 * the log: a cap only this record carries applies as written, and a cap
 * both carry applies at the smaller of the two, so a record can never buy a
 * session more budget than its deployment configured.
 */
'budget/caps': BudgetCaps
```

来源：[`packages/guard/budget-policy/src/types.ts:173`](../packages/guard/budget-policy/src/types.ts)

### `command/*`

<a id="commanddone--log-only"></a>

#### `command/done` — log-only

```ts persistence-catalog
/**
 * The paired command settled. `kind`/`text` carry the handler's verbatim
 * outcome (a thrown/aborted handler settles as `kind: 'error'` with the
 * rendered failure). A successful command may identify the earlier
 * authoritative domain event for a richer client-computed presentation.
 */
'command/done': {
  commandId: CommandId
  kind: 'success' | 'error'
  text?: string
  sourceEventSeq?: number
}
```

来源：[`packages/interaction/commands/src/types.ts:95`](../packages/interaction/commands/src/types.ts)

<a id="commandrun--log-only"></a>

#### `command/run` — log-only

```ts persistence-catalog
/**
 * A resolved slash command entered its handler. Log-only (never model
 * surface); paired with `command/done` by `commandId`, mirroring the
 * `tool/call`↔`tool/result` pairing. The payload is structured — `name`
 * and `args` are `parseCommand`'s own split (name and verbatim rawInput,
 * separator whitespace included), so a consumer (a projection unit
 * folding its own command records, a rich command card) never re-parses
 * a line. `args` is absent when the definition sets `recordInput: false`
 * because an authoritative domain event owns the input payload.
 */
'command/run': { commandId: CommandId; name: string; args?: string; source: CommandSource }
```

来源：[`packages/interaction/commands/src/types.ts:88`](../packages/interaction/commands/src/types.ts)

### `compaction/*`

<a id="compactionend--log-only"></a>

#### `compaction/end` — log-only

```ts persistence-catalog
/**
 * Marks the end of a compaction — log-only, releases the lock. Its owner
 * matches `compaction/start`; `error` records an unsuccessful attempt.
 */
'compaction/end': { compactionId: CompactionId; sourceCommandId?: CommandId; turn: number | null; error?: string }
```

来源：[`packages/compaction/compaction/src/types.ts:73`](../packages/compaction/compaction/src/types.ts)

<a id="compactionprune--log-only"></a>

#### `compaction/prune` — log-only

```ts persistence-catalog
/**
 * Shadow price of one model-free prune replacement — log-only, no
 * surfaceOp. The shared shadow-price protocol: a surface `replace` event
 * is priced by the metering event immediately before it (`compaction/summary`
 * for a summarizing compaction, this event for a prune), which states the
 * heuristic token price of the exact replaced range so a pure consumer
 * can subtract it without retaining per-node prices. The replacement MUST
 * be appended synchronously right after this event.
 */
'compaction/prune': {
  /** The replaced range's first and last surface-node seqs (a surface-position span, like {@link CompactionResult.shadowedRange}). */
  shadowedRange: { start: number; end: number }
  /** The seqs of all shadowed surface nodes, in surface order. */
  shadowedSeqs: number[]
  /** Heuristic price of the shadowed content under the token-meter's fixed estimator. */
  shadowedTokenCount: number
}
```

来源：[`packages/compaction/compaction/src/types.ts:83`](../packages/compaction/compaction/src/types.ts)

<a id="compactionstart--log-only"></a>

#### `compaction/start` — log-only

```ts persistence-catalog
/**
 * Marks the start of a compaction — log-only, holds the lock until
 * `compaction/end`. A numbered owner is strictly enclosed by that open turn;
 * `null` identifies a standalone manual transaction between turns.
 */
'compaction/start': { compactionId: CompactionId; sourceCommandId?: CommandId; turn: number | null }
```

来源：[`packages/compaction/compaction/src/types.ts:23`](../packages/compaction/compaction/src/types.ts)

<a id="compactionsummary--log-only"></a>

#### `compaction/summary` — log-only

```ts persistence-catalog
/**
 * Completed summary, its inputs, and its model call facts — log-only, no surfaceOp.
 * The summary content is in `data.summary`; the actual surface replacement
 * is performed by the immediately following `user/message` event that
 * shadows the compacted range. That adjacency is contractual — the
 * shadowed pricing fields are the replacement's shadow price, so a
 * consumer may pair a replacement with the metering event directly
 * before it (`compaction/prune` documents the shared protocol).
 */
'compaction/summary': {
  compactionId: CompactionId
  sourceCommandId?: CommandId
  summary: ContentBlock[]
  shadowedRange: { start: number; end: number }
  shadowedSeqs: number[]
  shadowedTokenCount: number
  /** The provider route that wrote the summary. */
  provider: string
  /**
   * The model that wrote the summary — the summarize call's envelope,
   * reported by the backend that made the call, logged so the one-shot
   * request is reconstructable from log + code and "which model wrote
   * this summary" has a durable answer (the reconstructability Agent Note).
   */
  model: string
  /** The generation cap the summarize call sent, when one applied. */
  maxTokens?: number
  /** The reasoning effort the summarize call asked for; absent when the route's own default applied. */
  reasoningEffort?: ReasoningEffortId
  /** Provider-reported token usage for the summarization request, when emitted. */
  usage?: TokenUsage
} & (
  | {
    /** Complete provider output before the backend's safe summary projection. */
    rawOutput: ContentBlock[]
    /** Identifies exactly one call through this context's `ctx.llm.stream()`. */
    llmStreamCall: true
  }
  | {
    /** Optional complete output from an unmarked template, remote, or other summarizer. */
    rawOutput?: ContentBlock[]
    /** An unmarked summary does not identify a call through this context's LLM seam. */
    llmStreamCall?: never
  }
)
```

类型：[ContentBlock](subsystems/core.md) · [TokenUsage](subsystems/llm-streaming.md)

来源：[`packages/compaction/compaction/src/types.ts:33`](../packages/compaction/compaction/src/types.ts)

### `composition/*`

<a id="compositionmanifest--log-only"></a>

#### `composition/manifest` — log-only

```ts persistence-catalog
/**
 * Every component one agent had in play when a step was proposed: its
 * `id@digest` address, kind, digest basis, provenance, lineage, and the
 * registry layer the winning registration sat in, ordered by address, with
 * `compositionSha256` hashing that ordered address list. Log-only, and
 * written only when the hash differs from the last manifest in the same
 * log, so a stable composition records exactly one event and a resumed
 * session re-emits nothing. Required on read: a build that cannot
 * interpret it would otherwise treat a composition it cannot name as a
 * known one.
 */
'composition/manifest': CompositionManifest
```

来源：[`packages/components/components-manifest/src/types.ts:64`](../packages/components/components-manifest/src/types.ts)

### `dataUse/*`

<a id="datauseterms--log-only"></a>

#### `dataUse/terms` — log-only

```ts persistence-catalog
/**
 * The contract terms this session's transcript is held under: the client
 * and agreement it belongs to, what it may be used for, where it may live,
 * how long it is kept, and which redaction profile an export applies.
 * Appended once at session start, and again for every later pin that
 * narrows the terms; the newest record is the one consumers read. Log-only
 * and never part of a model request.
 */
'dataUse/terms': DataUseTerms
```

来源：[`packages/governance/data-use/src/types.ts:19`](../packages/governance/data-use/src/types.ts)

### `environment/*`

<a id="environmentdelegation--log-only"></a>

#### `environment/delegation` — log-only

```ts persistence-catalog
/**
 * One attempt of a delegated cell, appended after the child run settled
 * and before the runner validates the tree it left: which provider ran it,
 * the run's parent-scoped id, how it ended, the structured result it
 * returned, the model usage this process can account for, and the model and
 * spend the child's own backend reported. Log-only — it never enters model
 * history, and it is the cell session's only record of an implementer whose
 * own transcript stays in its product.
 *
 * The model the cell ASKED for is on the `environment/run` stamp — its
 * `ladder` rung for this attempt, or its `model` for a run without one —
 * which the runner also passes to the provider, so a reader comparing the
 * two sees whether the child ran the arm's model and which concrete version
 * an alias resolved to.
 */
'environment/delegation': EnvironmentDelegation
```

来源：[`packages/improvement/environment-runner/src/types.ts:33`](../packages/improvement/environment-runner/src/types.ts)

<a id="environmentroute-limit--log-only"></a>

#### `environment/route-limit` — log-only

```ts persistence-catalog
/**
 * The end of a run whose model route refused to serve: the attempt the
 * refusal cut, the route, the failure as the LLM seam classified it, and
 * the instant the route stated its limit lifts. Appended once, right
 * before the run ends with `ENVIRONMENT_RUN_ROUTE_LIMIT` — after the
 * `turn/end` of a route attempt or the `environment/delegation` of a
 * delegated one — and never followed by a validation of that attempt, so
 * a fold reading it counts the cell as an error of the route rather than
 * as a failed certificate. Log-only; it never enters model history.
 */
'environment/route-limit': EnvironmentRouteLimit
```

来源：[`packages/improvement/environment-runner/src/types.ts:44`](../packages/improvement/environment-runner/src/types.ts)

<a id="environmentrun--log-only"></a>

#### `environment/run` — log-only

```ts persistence-catalog
/**
 * Environment run stamp: the environment, its content hashes, the
 * repetition, group, and district, the model route and the attempt ladder
 * over it with each rung's budget share, and the declared isolation of one
 * run, appended once before the run's first turn.
 */
'environment/run': EnvironmentRunStamp
```

来源：[`packages/improvement/environments/src/index.ts:42`](../packages/improvement/environments/src/index.ts)

### `feedback/*`

<a id="feedbackrecord--log-only"></a>

#### `feedback/record` — log-only

```ts persistence-catalog
/**
 * One recorded human remark about this session. Log-only and independent
 * of its trigger; it never enters model context or derived history.
 */
'feedback/record': { text: string }
```

来源：[`packages/feedback/command-feedback/src/index.ts:62`](../packages/feedback/command-feedback/src/index.ts)

### `goal/*`

<a id="goalchange--log-only"></a>

#### `goal/change` — log-only

```ts persistence-catalog
/**
 * Complete post-mutation goal state or clear tombstone.
 */
'goal/change': GoalChangeMeta
```

来源：[`packages/goal/goal/src/domain.ts:66`](../packages/goal/goal/src/domain.ts)

### `hook/*`

<a id="hookinvoked--log-only"></a>

#### `hook/invoked` — log-only

```ts persistence-catalog
/**
 * A hook command was invoked at a hook point — a log-only record (like
 * `compaction/*`; NOT a {@link SurfaceEventType}, carries no `surfaceOp`).
 * `dialect` is the bridge that ran it (`claude`/`codex`), `point`
 * the hook point (`PreToolUse`, `Stop`, …), `matcher` the matcher-group
 * pattern that selected it (absent for match-all), `handlerId` a stable id
 * for the command (so an invoked/result pair correlates). `turn` is the open
 * turn the invocation lives inside.
 */
'hook/invoked': {
  turn: number
  point: string
  dialect: HookDialect
  matcher?: string
  handlerId: string
}
```

来源：[`packages/hooks/hook-protocol/src/types.ts:19`](../packages/hooks/hook-protocol/src/types.ts)

<a id="hookresult--log-only"></a>

#### `hook/result` — log-only

```ts persistence-catalog
/**
 * Log-only outcome paired to `hook/invoked` by `handlerId`. Decision is the
 * parsed permission result, `stop` for `continue:false`, or `pass`; exit code
 * may be absent, stderr is bounded, and duration is wall-clock runtime.
 */
'hook/result': {
  turn: number
  point: string
  handlerId: string
  decision: string
  exitCode?: number
  stderrSummary?: string
  durationMs: number
}
```

来源：[`packages/hooks/hook-protocol/src/types.ts:31`](../packages/hooks/hook-protocol/src/types.ts)

### `judge/*`

<a id="judgesession--log-only"></a>

#### `judge/session` — log-only

```ts persistence-catalog
/**
 * The lineage assertion of one judge session: its own id, the session and
 * attempt it audits, and the workspace digest its copy reproduced.
 * Appended to the JUDGE's log before its first turn, so a verdict without
 * one is a verdict from a session nothing established as a judge. Log-only
 * — it never enters model history.
 */
'judge/session': JudgeSessionRecord
```

来源：[`packages/verification/judge/src/index.ts:62`](../packages/verification/judge/src/index.ts)

<a id="judgeverdict--log-only"></a>

#### `judge/verdict` — log-only

```ts persistence-catalog
/**
 * One reached verdict: the audited session and attempt, what the judge
 * decided, and the judge's own reason. Appended to the JUDGE's log after
 * its turn settles. Log-only — it never enters model history.
 */
'judge/verdict': JudgeVerdictRecord
```

来源：[`packages/verification/judge/src/index.ts:68`](../packages/verification/judge/src/index.ts)

### `llm/*`

<a id="llmretry--log-only"></a>

#### `llm/retry` — log-only

```ts persistence-catalog
/** Durable, non-surface record of one provider-routed retry scheduled after a failed request attempt. */
'llm/retry': LlmRetryEventData
```

来源：[`packages/llm/llm-retry/src/types.ts:9`](../packages/llm/llm-retry/src/types.ts)

<a id="llmretry-started--log-only"></a>

#### `llm/retry-started` — log-only

```ts persistence-catalog
/** Durable transition written after a retry wait succeeds and before the next request attempt starts. */
'llm/retry-started': LlmRetryStartedEventData
```

来源：[`packages/llm/llm-retry/src/types.ts:11`](../packages/llm/llm-retry/src/types.ts)

### `permission/*`

<a id="permissionpreset--log-only"></a>

#### `permission/preset` — log-only

```ts persistence-catalog
/**
 * Records the selected preset as durable, log-only user intent. The knob
 * events follow in the same turn and control execution; this event stays
 * out of the model transcript and lets {@link effectivePermissionPreset}
 * preserve a selection when bundles match.
 */
'permission/preset': { preset: string }
```

来源：[`packages/interaction/permission-presets/src/index.ts:50`](../packages/interaction/permission-presets/src/index.ts)

### `plan/*`

<a id="planmode--log-only"></a>

#### `plan/mode` — log-only

```ts persistence-catalog
/**
 * Whether plan mode is in force from this point on: log-only, non-surface,
 * whole-value replace. The last `plan/mode` wins; a log with none folds to
 * inactive through {@link foldPlanMode}.
 */
'plan/mode': { active: boolean }
```

来源：[`packages/plan/plan-mode/src/index.ts:53`](../packages/plan/plan-mode/src/index.ts)

### `program/*`

<a id="programdelegation--log-only"></a>

#### `program/delegation` — log-only

```ts persistence-catalog
/**
 * One attempt of a delegated department ran as one child of an external
 * coding agent and ended: the attempt it served, the provider and run it
 * used, and what that run came to. Appended to the department's own session
 * after the run settled and before its checks execute, so a restarting
 * process continues after the attempts the log records instead of running
 * one a second time. No model request of this session carries it, and
 * nothing of the child's own history reaches this log.
 */
'program/delegation': ProgramDelegation
```

来源：[`packages/improvement/program/src/types.ts:328`](../packages/improvement/program/src/types.ts)

<a id="programend--log-only"></a>

#### `program/end` — log-only

```ts persistence-catalog
/**
 * Closing record of one program: how it ended and, for a released one, the
 * certified merged head it delivered. Its presence is what marks the
 * program finished, so a session with `program/start` and no `program/end`
 * is exactly what a later process reconciles.
 */
'program/end': ProgramEnd
```

来源：[`packages/improvement/program/src/types.ts:311`](../packages/improvement/program/src/types.ts)

<a id="programgoal--log-only"></a>

#### `program/goal` — log-only

```ts persistence-catalog
/**
 * One goal of the program changed status: the key, the new status, and the
 * department session, worktree, committed revision and tree, or reason that
 * status carries. Appended after the fact it records is durable — the
 * worktree exists, the department session is flushed, the certificate is in
 * the department's own log over a clean worktree — so the ledger never
 * claims a state the departments cannot show.
 */
'program/goal': ProgramGoalRecord
```

来源：[`packages/improvement/program/src/types.ts:288`](../packages/improvement/program/src/types.ts)

<a id="programintegration--log-only"></a>

#### `program/integration` — log-only

```ts persistence-catalog
/**
 * The integration of the program: `running` once the merged worktree
 * exists, then `certified` with the merged head its certificate covers, or
 * `failed` with the reason. One `running` record stands for one integration
 * — a later process takes that record over rather than adding a second —
 * and both closing records carry what the integration session was denied.
 * Departments move to `merged` only after the `certified` record.
 */
'program/integration': ProgramIntegrationRecord
```

来源：[`packages/improvement/program/src/types.ts:297`](../packages/improvement/program/src/types.ts)

<a id="programmember--log-only"></a>

#### `program/member` — log-only

```ts persistence-catalog
/**
 * This session belongs to one program: the program and the key it works.
 * Appended once at creation, to the department or integration session
 * rather than to the program's own, so a reader folding sessions can group
 * a program's work without the ledger.
 */
'program/member': ProgramMember
```

来源：[`packages/improvement/program/src/types.ts:318`](../packages/improvement/program/src/types.ts)

<a id="programresume--log-only"></a>

#### `program/resume` — log-only

```ts persistence-catalog
/**
 * A later process picked this program up: the count per status over every
 * goal of the spec, as reconciled from the department logs and worktrees.
 * Appended after the status changes that reconciliation discovered and
 * before any department is resumed or started.
 */
'program/resume': ProgramResume
```

来源：[`packages/improvement/program/src/types.ts:304`](../packages/improvement/program/src/types.ts)

<a id="programstart--log-only"></a>

#### `program/start` — log-only

```ts persistence-catalog
/**
 * Opening record of one program: the identity its frozen spec digests to,
 * the spec verbatim, the revision every worktree is created from, and the
 * attested artefact when the deployment required one. Appended once, before
 * the first department exists, and the only event that tells a later
 * process a program exists to reconcile.
 */
'program/start': ProgramStart
```

来源：[`packages/improvement/program/src/types.ts:279`](../packages/improvement/program/src/types.ts)

### `read-barrier/*`

<a id="read-barrierattestation--log-only"></a>

#### `read-barrier/attestation` — log-only

```ts persistence-catalog
/**
 * One host attestation the barrier verified: a file at the configured
 * `hostAttestation` path that is owned by another operating-system account
 * and unwritable by this one. Log-only — it never enters model history.
 */
'read-barrier/attestation': ReadBarrierAttestation
```

来源：[`packages/verification/read-barrier/src/index.ts:72`](../packages/verification/read-barrier/src/index.ts)

<a id="read-barrierdenied--log-only"></a>

#### `read-barrier/denied` — log-only

```ts persistence-catalog
/**
 * One read the barrier refused: the role that was refused, the seam that
 * refused it, the model-facing path, and the barrier root in force.
 * Log-only — it never enters model history.
 */
'read-barrier/denied': ReadBarrierDenial
```

来源：[`packages/verification/read-barrier/src/index.ts:58`](../packages/verification/read-barrier/src/index.ts)

<a id="read-barrierscope--log-only"></a>

#### `read-barrier/scope` — log-only

```ts persistence-catalog
/**
 * The composition one session was granted, appended before its first
 * `request/header`: the role, the preset that declared it, the denied
 * directories, one census entry per visible tool with the authorities its
 * definition declares, and one enforcement entry per path-opening
 * capability. Log-only — it never enters model history.
 */
'read-barrier/scope': ReadBarrierScope
```

来源：[`packages/verification/read-barrier/src/index.ts:66`](../packages/verification/read-barrier/src/index.ts)

### `request/*`

<a id="requestcontext--log-only"></a>

#### `request/context` — log-only

```ts persistence-catalog
/**
 * Route metadata for the next request, logged only when the route or capacity
 * changes. It does not participate in request reconstruction or header equality.
 */
'request/context': RequestContext
```

来源：[`packages/core/session/src/types.ts:326`](../packages/core/session/src/types.ts)

<a id="requestheader--log-only"></a>

#### `request/header` — log-only

```ts persistence-catalog
/**
 * Full header for the next request, appended inside its step before dispatch.
 * It is log-only; the latest snapshot reconstructs the request header.
 */
'request/header': { header: EpochHeader; reason: RequestHeaderReason }
```

来源：[`packages/core/session/src/types.ts:321`](../packages/core/session/src/types.ts)

<a id="requestmodel-switch--log-only"></a>

#### `request/model-switch` — log-only

```ts persistence-catalog
/**
 * The provider answers this session's requests for one route and model with
 * another model from here on, because the model it asked declined a request.
 * The route's adapter appends one record per change, when the provider
 * reports it and before the answer, and asks the latest record's `to` for
 * every later request on that route and model, so the change holds for the
 * rest of the session. Log-only; an auxiliary request may append it outside
 * any turn.
 */
'request/model-switch': RequestModelSwitch
```

来源：[`packages/core/session/src/types.ts:336`](../packages/core/session/src/types.ts)

### `sandbox/*`

<a id="sandboxmode--log-only"></a>

#### `sandbox/mode` — log-only

```ts persistence-catalog
/**
 * The session's sandbox mode was switched — log-only (like `approval/*`;
 * NOT a surface event, carries no `surfaceOp`): durable and replayable,
 * never in the model transcript. The LAST such event is the session's
 * override ({@link effectiveSandboxMode}). `source: 'delegation'` marks
 * an override seeded into a child; an absent source is a runtime switch.
 */
'sandbox/mode': {
  mode: SandboxMode
  /** Marks an override seeded into a child at delegation. */
  source?: 'delegation'
}
```

来源：[`packages/sandbox/sandbox-policy/src/session-mode.ts:33`](../packages/sandbox/sandbox-policy/src/session-mode.ts)

### `schedule/*`

<a id="schedulechange--log-only"></a>

#### `schedule/change` — log-only

```ts persistence-catalog
/**
 * Versioned Schedule mutation. The owning package validates the complete
 * session-local transition stream before accepting a candidate event.
 */
'schedule/change': ScheduleChange
```

类型：[ScheduleChange](subsystems/schedule.md)

来源：[`packages/schedule/schedule/src/types.ts:219`](../packages/schedule/schedule/src/types.ts)

### `session/*`

<a id="sessionend-seed--log-only"></a>

#### `session/end-seed` — log-only

```ts persistence-catalog
/**
 * Marks the end of a constructor seed. Events before it have smaller seq
 * values and came from the seed (resume, fork, or replay); this lifecycle
 * produced none of them. This log-only event is the durable projection of
 * {@link Session.firstLiveSeq}. Its payload is empty — position and `time`
 * carry the meaning.
 *
 * Locate the LAST one in stored history. A seed already ending in one is not
 * re-marked, so reopening an untouched session does not grow its log per
 * pickup and the event need not be at the current `firstLiveSeq`.
 *
 * `Session`'s constructor is the only legitimate writer. The invariant
 * companion deliberately constrains nothing here, so a plugin appending one
 * would silently classify every live bracket before it as seed history.
 *
 * An owner of a standalone open/close bracket (`compaction/start` …
 * `compaction/end`) reads it because seed history and live work are otherwise
 * byte-identical: an unmatched opening marker before this event belongs to
 * an ended lifecycle, whatever ended it. NOT a liveness signal about other
 * writers — a concurrently live session holds its own boundary elsewhere,
 * so tolerating concurrent writers needs a signal beyond the log.
 */
'session/end-seed': Record<string, never>
```

来源：[`packages/core/session/src/types.ts:359`](../packages/core/session/src/types.ts)

<a id="sessiontitle--log-only"></a>

#### `session/title` — log-only

```ts persistence-catalog
/**
 * Latest-wins session title snapshot. Log-only: it never enters the model
 * surface or derived history.
 */
'session/title': SessionTitleEventData
```

类型：[SessionTitleEventData](subsystems/session-title.md)

来源：[`packages/session/session-title/src/index.ts:100`](../packages/session/session-title/src/index.ts)

<a id="sessiontitle-llm-request--log-only"></a>

#### `session/title-llm-request` — log-only

```ts persistence-catalog
/** Log-only pre-dispatch record of one session-title model request. */
'session/title-llm-request': SessionTitleLlmRequestEventData
```

类型：[SessionTitleLlmRequestEventData](subsystems/session-title.md)

来源：[`packages/session/session-title-llm/src/index.ts:43`](../packages/session/session-title-llm/src/index.ts)

### `shift/*`

<a id="shiftcell--log-only"></a>

#### `shift/cell` — log-only

```ts persistence-catalog
/**
 * One cell of the shift settled: the cell's coordinates, the session the
 * runner created for it when one exists, and its outcome. Appended once
 * per cell, after the cell's own session is durable — including for an
 * orphan a later process found stamped but unrecorded, which it records as
 * `interrupted` and never runs again.
 */
'shift/cell': ShiftCellRecord
```

来源：[`packages/improvement/shifts/src/types.ts:30`](../packages/improvement/shifts/src/types.ts)

<a id="shiftend--log-only"></a>

#### `shift/end` — log-only

```ts persistence-catalog
/**
 * Closing record of one shift: how it ended, the tokens this process's
 * cells spent, and the cell counts per outcome. Its presence is what marks
 * the shift finished, so a session with `shift/start` and no `shift/end`
 * is exactly what a later process resumes.
 */
'shift/end': ShiftEnd
```

来源：[`packages/improvement/shifts/src/types.ts:49`](../packages/improvement/shifts/src/types.ts)

<a id="shiftresume--log-only"></a>

#### `shift/resume` — log-only

```ts persistence-catalog
/**
 * A later process picked this shift up: the cells already settled and the
 * cells this process runs. Appended after the orphans of the interrupted
 * process are recorded and before the pending cells start.
 */
'shift/resume': ShiftResume
```

来源：[`packages/improvement/shifts/src/types.ts:36`](../packages/improvement/shifts/src/types.ts)

<a id="shiftskipped--log-only"></a>

#### `shift/skipped` — log-only

```ts persistence-catalog
/**
 * The slot was refused and no shift started: the plan digest and slot time
 * that were refused, and why. It is the only event of its session, so a
 * refused slot is as durable as a run one.
 */
'shift/skipped': ShiftSkipped
```

来源：[`packages/improvement/shifts/src/types.ts:42`](../packages/improvement/shifts/src/types.ts)

<a id="shiftstart--log-only"></a>

#### `shift/start` — log-only

```ts persistence-catalog
/**
 * Opening record of one shift: the identity the slot froze, the digest its
 * plan hashes to, the frozen plan verbatim, and the slot time the cadence
 * computed. Appended once, before the shift's first cell starts, and the
 * only event that tells a later process a shift exists to resume.
 */
'shift/start': ShiftStart
```

来源：[`packages/improvement/shifts/src/types.ts:22`](../packages/improvement/shifts/src/types.ts)

### `signoff/*`

<a id="signoffrecorded--log-only"></a>

#### `signoff/recorded` — log-only

```ts persistence-catalog
/**
 * One attributed human decision: which transition it closes, who the
 * deployment says signed it, the digest of the artefact signed, and the
 * pointers to what the signer had in view. Appended once per signature,
 * log-only and never part of a model request; a transition may be signed
 * again, and the newest record of a transition is the one consumers read.
 */
'signoff/recorded': SignoffRecord
```

来源：[`packages/governance/signoff/src/types.ts:18`](../packages/governance/signoff/src/types.ts)

### `step/*`

<a id="stepend--log-only"></a>

#### `step/end` — log-only

```ts persistence-catalog
/** Closes step `step` of turn `turn`. */
'step/end': { turn: number; step: number }
```

来源：[`packages/core/session/src/types.ts:273`](../packages/core/session/src/types.ts)

<a id="stepstart--log-only"></a>

#### `step/start` — log-only

```ts persistence-catalog
/** Opens step `step` of turn `turn` — one model call plus the tool executions it requested. */
'step/start': { turn: number; step: number }
```

来源：[`packages/core/session/src/types.ts:271`](../packages/core/session/src/types.ts)

### `subagent/*`

<a id="subagentdescriptor--log-only"></a>

#### `subagent/descriptor` — log-only

```ts persistence-catalog
/**
 * Durable identity and lifecycle mode of a session-backed subagent child,
 * appended once by the establishing provider inside the child's initial
 * turn, before its first request. Continuable records also carry their
 * resumable composition. Log-only: it carries no `surfaceOp`, never enters
 * model history, and survives compaction.
 */
'subagent/descriptor': SubagentDescriptorData
```

来源：[`packages/subagent/subagent/src/descriptor.ts:37`](../packages/subagent/subagent/src/descriptor.ts)

### `todo/*`

<a id="todowrite--log-only"></a>

#### `todo/write` — log-only

```ts persistence-catalog
/** Whole-list snapshot; latest write wins on replay. Log-only UI state; never derived history. */
'todo/write': { todos: TodoItem[] }
```

类型：[TodoItem](subsystems/session.md)

来源：[`packages/core/session/src/types.ts:316`](../packages/core/session/src/types.ts)

### `tool/*`

<a id="toolcall--log-only"></a>

#### `tool/call` — log-only

```ts persistence-catalog
/**
 * The model requested one tool invocation: `name` with the raw `arguments`
 * JSON string exactly as the model produced it (unparsed). `callId` pairs the
 * call with its `tool/result`.
 */
'tool/call': { turn: number; step: number; callId: CallId; name: string; arguments: string }
```

类型：[CallId](subsystems/core.md)

来源：[`packages/core/session/src/types.ts:296`](../packages/core/session/src/types.ts)

<a id="toolcode-dispatch--log-only"></a>

#### `tool/code-dispatch` — log-only

```ts persistence-catalog
/**
 * One bridged sub-dispatch SETTLING: the pairing ids (matching the
 * `tool/code-dispatch-start` with the same `subCallId`), the tool `name`
 * with the same JSON-normalized `arguments`, and the sub-call's complete
 * model-facing outcome in `tool/result`'s own vocabulary
 * (`content` + `isError`), so UIs render a sub-call through the exact
 * code path that renders a native call. Every started sub-call settles
 * with exactly one of these (abort included: the aborted pipeline result
 * is an `isError` outcome).
 * Log-only: `deriveMessages()` ignores it, so sub-calls never re-enter
 * model context; persistence and UIs get every call. Appended inside the
 * parent `run_code`'s execution (the bridge drains in-flight dispatches
 * before returning), so its execution-enclosure relation holds by
 * construction.
 */
'tool/code-dispatch': CodeDispatchEventData
```

来源：[`packages/core/tools/src/types.ts:79`](../packages/core/tools/src/types.ts)

<a id="toolcode-dispatch-start--log-only"></a>

#### `tool/code-dispatch-start` — log-only

```ts persistence-catalog
/**
 * One sub-dispatch STARTING inside a `run_code` program: the parent
 * `run_code` call id, the deterministic sub-call id (`<parent>:code:<n>`,
 * numbered in submission order), and the tool `name` with its
 * JSON-normalized `arguments` — the exact value dispatched, normalized
 * BEFORE dispatch, so this append can never fail on payload shape.
 * Appended when the scheduler actually starts the call (not at
 * submission), so a start means the tool body pipeline was entered; a
 * call abandoned in the queue logs nothing. Log-only: `deriveMessages()`
 * ignores it; UIs use it for live per-sub-call running state and pair it
 * with `tool/code-dispatch` by `subCallId` (timing = the two events'
 * `time` fields).
 */
'tool/code-dispatch-start': CodeDispatchStartEventData
```

来源：[`packages/core/tools/src/types.ts:63`](../packages/core/tools/src/types.ts)

<a id="toolresult--surface"></a>

#### `tool/result` — surface

```ts persistence-catalog
/**
 * A completed tool call's model-facing result, optional internal failure
 * identity, and optional tool-private `meta` presentation payload. `meta` is
 * opaque to the core (the producing tool owns its shape and reads it back in
 * `presentResult`) but MUST be JSON-serializable: `Session.append`
 * runtime-validates all event data with `isJsonValue`, so a non-serializable
 * `meta` is rejected at the source, and the durable log reproduces the
 * identical card on replay. Absent
 * unless the tool attaches one (e.g. `dsh-tool-fs` carries its result-time
 * contextual diff here).
 */
'tool/result': {
  turn: number
  step: number
  message: ToolResultMessage
  error?: { name: string; code: string }
  meta?: JsonValue
}
```

来源：[`packages/core/session/src/types.ts:308`](../packages/core/session/src/types.ts)

### `tool-workflow/*`

<a id="tool-workflowagent-end--log-only"></a>

#### `tool-workflow/agent-end` — log-only

```ts persistence-catalog
/**
 * Records one member settlement.
 * @param data - run identity, paired member sequence, and outcome.
 */
'tool-workflow/agent-end': ToolWorkflowAgentEndData
```

来源：[`packages/workflow/tool-workflow/src/types.ts:57`](../packages/workflow/tool-workflow/src/types.ts)

<a id="tool-workflowagent-start--log-only"></a>

#### `tool-workflow/agent-start` — log-only

```ts persistence-catalog
/**
 * Records one published workflow member.
 * @param data - run identity, member sequence, display identity, and child Session.
 */
'tool-workflow/agent-start': ToolWorkflowAgentStartData
```

来源：[`packages/workflow/tool-workflow/src/types.ts:52`](../packages/workflow/tool-workflow/src/types.ts)

<a id="tool-workflowrun-end--log-only"></a>

#### `tool-workflow/run-end` — log-only

```ts persistence-catalog
/**
 * Closes one workflow record after cleanup.
 * @param data - stable run identity and terminal reason.
 */
'tool-workflow/run-end': ToolWorkflowRunEndData
```

来源：[`packages/workflow/tool-workflow/src/types.ts:62`](../packages/workflow/tool-workflow/src/types.ts)

<a id="tool-workflowrun-start--log-only"></a>

#### `tool-workflow/run-start` — log-only

```ts persistence-catalog
/**
 * Opens one top-level workflow record.
 * @param data - stable run identity and display name.
 */
'tool-workflow/run-start': ToolWorkflowRunStartData
```

来源：[`packages/workflow/tool-workflow/src/types.ts:47`](../packages/workflow/tool-workflow/src/types.ts)

### `turn/*`

<a id="turnend--log-only"></a>

#### `turn/end` — log-only

```ts persistence-catalog
/**
 * Closes turn `turn` with the {@link TurnEndReason} that ended it. A turn
 * with no entered step has no `step/start` or `step/end`. The loop does not await a
 * flush at turn boundaries: `dsh-session-checkpoint-policy` owns the
 * per-request durability checkpoint, and consumers that read storage after
 * `whenIdle()` flush themselves. Success commits the turn; rejection is
 * reported live and does not prevent later work.
 */
'turn/end': { turn: number; reason: TurnEndReason }
```

类型：[TurnEndReason](subsystems/session.md)

来源：[`packages/core/session/src/types.ts:269`](../packages/core/session/src/types.ts)

<a id="turnstart--log-only"></a>

#### `turn/start` — log-only

```ts persistence-catalog
/**
 * Opens turn `turn` before the loop claims queued input or runs pre-step.
 * Rejection, empty input, cancellation, or failure may close it with no
 * step; otherwise the following identified `user/message` event or batch
 * records the messages entering the step.
 */
'turn/start': { turn: number }
```

来源：[`packages/core/session/src/types.ts:260`](../packages/core/session/src/types.ts)

### `usage/*`

<a id="usageforeign--log-only"></a>

#### `usage/foreign` — log-only

```ts persistence-catalog
/**
 * Spend one session incurred outside its own model route, as the
 * implementer that did the work reported it: the `ref` the work is
 * identified by, the `source` that did it, its billed `inputTokens` and
 * `outputTokens`, and its `costEur` where the deployment could convert the
 * price its backend stated. The fold adds every record to the spend the
 * caps are measured against, so a delegated session breaches the same caps,
 * in the same order, and records the same `budget/breach` as one that ran
 * its own route.
 */
'usage/foreign': UsageForeign
```

来源：[`packages/guard/budget-policy/src/types.ts:208`](../packages/guard/budget-policy/src/types.ts)

<a id="usagepriced--log-only"></a>

#### `usage/priced` — log-only

```ts persistence-catalog
/**
 * One `assistant/message` of a priced route — a `provider/model` the
 * configured pricing table names — priced at the rates that table held:
 * `costEur = (inputTokens * inputEurPerMillionTokens + outputTokens *
 * outputEurPerMillionTokens) / 1_000_000`, with `pricingDigest` naming the
 * table version those rates came from. A route the table does not name gets
 * no event, so cost per session replays from the log for exactly the steps
 * the deployment had priced when they ran.
 */
'usage/priced': UsagePriced
```

来源：[`packages/guard/budget-policy/src/types.ts:197`](../packages/guard/budget-policy/src/types.ts)

### `user/*`

<a id="usermessage--surface"></a>

#### `user/message` — surface

```ts persistence-catalog
/**
 * A user-role message on the model-visible surface: a direct human prompt
 * (the queued message claimed for this turn), a synthetic `agent.inject()`
 * context (file-change notices, subdir AGENTS.md, skill content, cron
 * notifications, …), or an entered goal continuation round. All three
 * project their `content` verbatim; `source` tells them apart.
 */
'user/message': UserMessage
```

来源：[`packages/core/session/src/types.ts:281`](../packages/core/session/src/types.ts)

### `verification/*`

<a id="verificationcertificate--log-only"></a>

#### `verification/certificate` — log-only

```ts persistence-catalog
/**
 * Fully passing run of the current standard revision.
 */
'verification/certificate': CertificateChangeMeta
```

来源：[`packages/verification/verification/src/domain.ts:116`](../packages/verification/verification/src/domain.ts)

<a id="verificationdirective--log-only"></a>

#### `verification/directive` — log-only

```ts persistence-catalog
/**
 * Root-cause failure aggregation addressed to the implementer.
 */
'verification/directive': DirectiveChangeMeta
```

来源：[`packages/verification/verification/src/domain.ts:120`](../packages/verification/verification/src/domain.ts)

<a id="verificationrelaxation--log-only"></a>

#### `verification/relaxation` — log-only

```ts persistence-catalog
/**
 * One evidenced check removal with the complete post-relaxation state.
 */
'verification/relaxation': RelaxationChangeMeta
```

来源：[`packages/verification/verification/src/domain.ts:108`](../packages/verification/verification/src/domain.ts)

<a id="verificationrun--log-only"></a>

#### `verification/run` — log-only

```ts persistence-catalog
/**
 * One executed run of the current standard revision, passing or failing.
 */
'verification/run': VerificationRunChangeMeta
```

来源：[`packages/verification/verification/src/domain.ts:112`](../packages/verification/verification/src/domain.ts)

<a id="verificationstandard--log-only"></a>

#### `verification/standard` — log-only

```ts persistence-catalog
/**
 * Complete post-mutation completion-standard state (author or extend).
 */
'verification/standard': StandardChangeMeta
```

来源：[`packages/verification/verification/src/domain.ts:104`](../packages/verification/verification/src/domain.ts)

### `web/*`

<a id="webdeepseek-search-llm-request--log-only"></a>

#### `web/deepseek-search-llm-request` — log-only

```ts persistence-catalog
/** Secret-free auxiliary DeepSeek search request recorded before dispatch. */
'web/deepseek-search-llm-request': DeepSeekSearchLlmRequest
```

来源：[`packages/web/web-search-deepseek/src/provider.ts:83`](../packages/web/web-search-deepseek/src/provider.ts)
