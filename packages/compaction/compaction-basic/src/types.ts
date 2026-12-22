/**
 * Configuration vocabulary for the replay-aware basic compaction backend.
 *
 * @module @deepseek-ai/dsh-compaction-basic/types
 */

import type { LlmCallConfig, ReasoningEffortId } from '@deepseek-ai/dsh-llm'

/** Policy fields shared by the default policy and exact model overrides. */
export interface CompactionPolicyConfig {
  /** Compact at this fraction of the model's context window. Defaults to `0.8`. */
  thresholdRatio?: number
  /**
   * Compact at this many tokens already, whatever the window would still hold.
   * Where a conversation is cut is a choice about cost and quality; the window
   * is a property of the model, and `thresholdRatio` of it stays the upper
   * limit. Absent, the ratio alone decides.
   */
  thresholdTokens?: number
  /**
   * Recent context retained as a fraction of the model's window, or of
   * `thresholdTokens / thresholdRatio` where that is smaller. Defaults to `0.16`.
   */
  retainRatio?: number
  /** Absolute recent-context budget below the threshold; mutually exclusive with `retainRatio`. */
  retainTokens?: number
  /** Summary provider; set together with `summarizationModel`, or inherit the conversation target. */
  summarizationProvider?: string
  /** Summary model; set together with `summarizationProvider`, or inherit the conversation target. */
  summarizationModel?: string
  /**
   * Reasoning effort of the summary request, an id the adapter offers for the
   * model that writes the summary. Defaults to `''`, the route's own default. It
   * belongs to the summary target: an override that sets the target starts
   * without an inherited effort.
   */
  summarizationReasoningEffort?: string
  /** Provider generation cap for summarization, reasoning included. Defaults to `8192`. */
  maxTokens?: number
  /** Extra attempts after the first compaction when pressure remains above threshold. Defaults to `1`. */
  compactionRetries?: number
  /**
   * Growth of the conversation, as a fraction of the model's window, before a
   * failed compaction under pressure is tried again. Every attempt pays for the
   * whole replaced range, and a lasting cause would repeat it before every step.
   * Defaults to `0.05`; `0` tries again before every step. Overflow recovery
   * never waits.
   */
  failureBackoffRatio?: number
  /** Maximum retries after canonical context overflow; `0` disables recovery. Defaults to `1`. */
  maxOverflowRetries?: number
  /**
   * Whether the tool-result pruner runs before a compaction under pressure.
   * Defaults to `true`. `false` summarizes at once, for a provider that has to
   * store the whole remaining conversation again after any change of it.
   * Overflow recovery prunes in both cases.
   */
  pruneUnderPressure?: boolean
  /**
   * What the summary request shows the model: the replaced `span` alone (the
   * default), or the whole `conversation`, retained tail included, for a
   * provider that reads a conversation from its cache only when the request
   * continues all of it. Overflow recovery always shows the span.
   */
  summaryInput?: SummaryInput
  /**
   * Characters of the user's own messages, their tags included, that a
   * checkpoint keeps word for word beside its summary, never more than one for
   * each token it replaces. Defaults to `40000`; `0` leaves them to the summary.
   */
  userMessageChars?: number
}

/** Messages a summary request carries before its instruction. */
export type SummaryInput = 'span' | 'conversation'

/** Exact provider/model override merged over the default compaction policy. */
export interface ModelCompactPolicyConfig extends CompactionPolicyConfig {
  /** Registered provider route to match. */
  provider: string
  /** Exact routed model id to match within `provider`. */
  model: string
}

/** Basic compaction configuration with an optional exact-target policy table. */
export interface BasicCompactionConfig extends CompactionPolicyConfig {
  /** Exact provider/model overrides; duplicate targets fail plugin load. */
  modelPolicies?: ModelCompactPolicyConfig[]
  /** Enable automatic step-boundary pressure and overflow-recovery listeners. Defaults to `true`. */
  auto?: boolean
}

/** Exactly one validated retention form. */
export type ResolvedRetention =
  | { readonly retainRatio: number; readonly retainTokens?: never }
  | { readonly retainRatio?: never; readonly retainTokens: number }

/** Validated policy fields shared before and after exact-target matching. */
interface ResolvedPolicyFields {
  readonly thresholdRatio: number
  readonly thresholdTokens?: number
  readonly summarizationProvider: string
  readonly summarizationModel: string
  readonly summarizationReasoningEffort?: ReasoningEffortId
  readonly maxTokens: number
  readonly compactionRetries: number
  readonly failureBackoffRatio: number
  readonly maxOverflowRetries: number
  readonly pruneUnderPressure: boolean
  readonly summaryInput: SummaryInput
  readonly userMessageChars: number
}

/** Validated immutable config whose target-specific defaults remain unresolved. */
export type ResolvedConfig = ResolvedPolicyFields & ResolvedRetention & {
  readonly modelPolicies: readonly Readonly<ModelCompactPolicyConfig>[]
  readonly auto: boolean
}

/** Fully merged policy for one routed conversation target, before capacity scaling. */
export type ResolvedTargetPolicy = ResolvedPolicyFields & ResolvedRetention & {
  readonly target: Pick<LlmCallConfig, 'provider' | 'model'>
}

/** One routed model's concrete pressure and retention budget. */
export type ResolvedCompactSpec = Omit<ResolvedTargetPolicy, 'retainRatio' | 'retainTokens' | 'failureBackoffRatio'> & {
  readonly contextWindow: number
  readonly thresholdTokens: number
  readonly retainTokens: number
  readonly failureBackoffTokens: number
}
