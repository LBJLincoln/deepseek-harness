/**
 * Load-time validation and routed-model policy resolution for compaction-basic.
 *
 * @module @deepseek-ai/dsh-compaction-basic/config
 */

import { deepFreeze, ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import type { LlmCallConfig } from '@deepseek-ai/dsh-llm'
import type {
  BasicCompactionConfig,
  CompactionPolicyConfig,
  ModelCompactPolicyConfig,
  ResolvedCompactSpec,
  ResolvedConfig,
  ResolvedRetention,
  ResolvedTargetPolicy,
  SummaryInput,
} from './types.ts'

/** Default request-pressure fraction for every routed model. */
const DEFAULT_THRESHOLD_RATIO = 0.8

/** Default verbatim-tail fraction for every routed model. */
const DEFAULT_RETAIN_RATIO = 0.16

/** Default growth, as a fraction of the window, before a failed compaction is tried again. */
const DEFAULT_FAILURE_BACKOFF_RATIO = 0.05

/** Selectable contents of a summary request. */
export const SUMMARY_INPUTS: readonly SummaryInput[] = Object.freeze(['span', 'conversation'])

/**
 * Default room for the user's own messages in a checkpoint, about four times
 * the longest task message of the recorded sessions this policy was chosen on.
 */
const DEFAULT_USER_MESSAGE_CHARS = 40_000

/** Fields shared by top-level defaults and exact-target overrides. */
const POLICY_CONFIG_KEYS = [
  'thresholdRatio',
  'thresholdTokens',
  'retainRatio',
  'retainTokens',
  'summarizationProvider',
  'summarizationModel',
  'summarizationReasoningEffort',
  'maxTokens',
  'compactionRetries',
  'failureBackoffRatio',
  'maxOverflowRetries',
  'pruneUnderPressure',
  'summaryInput',
  'userMessageChars',
] as const

/** Complete public top-level configuration key set. */
const BASIC_COMPACT_CONFIG_KEYS: ReadonlySet<string> = new Set([
  ...POLICY_CONFIG_KEYS,
  'modelPolicies',
  'auto',
])

/** Complete exact-target override key set. */
const MODEL_POLICY_KEYS: ReadonlySet<string> = new Set([
  'provider',
  'model',
  ...POLICY_CONFIG_KEYS,
])

/** Target-specific pressure configuration failure eligible for warning suppression. */
export class TargetPressureConfigError extends Error {
  /**
   * @param targetKey - exact provider/model route used as the warning key.
   * @param message - actionable configuration failure detail.
   */
  constructor(readonly targetKey: string, message: string) {
    super(message)
  }
}

/**
 * Resolve and validate service defaults plus exact-target partial overrides.
 * @param config - untrusted plugin configuration after Loader normalization.
 * @returns detached immutable defaults and validated exact-target overrides.
 */
export function resolveConfig(config: BasicCompactionConfig = {}): ResolvedConfig {
  validateKeys(config, BASIC_COMPACT_CONFIG_KEYS, 'BasicCompactionConfig')
  validatePolicy(config, 'BasicCompactionConfig')
  if (config.auto !== undefined && typeof config.auto !== 'boolean') {
    throw new Error('BasicCompactionConfig: auto must be a boolean')
  }

  const thresholdRatio = config.thresholdRatio ?? DEFAULT_THRESHOLD_RATIO
  const retention = resolveRetention(config, { retainRatio: DEFAULT_RETAIN_RATIO })
  validateRetention(thresholdRatio, config.thresholdTokens, retention, 'BasicCompactionConfig')
  const modelPolicies = resolveModelPolicies(config.modelPolicies)
  for (const [index, policy] of modelPolicies.entries()) {
    validateRetention(
      policy.thresholdRatio ?? thresholdRatio,
      policy.thresholdTokens ?? config.thresholdTokens,
      resolveRetention(policy, retention),
      `BasicCompactionConfig: modelPolicies[${index}]`,
    )
  }

  return deepFreeze({
    thresholdRatio,
    ...config.thresholdTokens === undefined ? {} : { thresholdTokens: config.thresholdTokens },
    ...retention,
    summarizationProvider: config.summarizationProvider ?? '',
    summarizationModel: config.summarizationModel ?? '',
    ...summaryEffort(config.summarizationReasoningEffort),
    maxTokens: config.maxTokens ?? 8192,
    compactionRetries: config.compactionRetries ?? 1,
    failureBackoffRatio: config.failureBackoffRatio ?? DEFAULT_FAILURE_BACKOFF_RATIO,
    maxOverflowRetries: config.maxOverflowRetries ?? 1,
    pruneUnderPressure: config.pruneUnderPressure ?? true,
    summaryInput: config.summaryInput ?? 'span',
    userMessageChars: config.userMessageChars ?? DEFAULT_USER_MESSAGE_CHARS,
    modelPolicies,
    auto: config.auto ?? true,
  })
}

/**
 * Merge the exact provider/model override over the validated default policy.
 * @param config - validated service defaults and override table.
 * @param target - exact durable provider/model route to match.
 * @returns detached immutable policy before model-capacity scaling.
 */
export function resolveTargetPolicy(
  config: ResolvedConfig,
  target: Pick<LlmCallConfig, 'provider' | 'model'>,
): ResolvedTargetPolicy {
  const override = config.modelPolicies.find(policy => (
    policy.provider === target.provider && policy.model === target.model
  ))
  const inheritedRetention: ResolvedRetention = config.retainTokens === undefined
    ? { retainRatio: config.retainRatio }
    : { retainTokens: config.retainTokens }
  const thresholdTokens = override?.thresholdTokens ?? config.thresholdTokens
  // An effort is an id of the model that writes the summary, so an override
  // that names another writer does not inherit it.
  const inheritedEffort = override?.summarizationModel === undefined ? config.summarizationReasoningEffort : undefined
  return deepFreeze({
    target: { provider: target.provider, model: target.model },
    thresholdRatio: override?.thresholdRatio ?? config.thresholdRatio,
    ...thresholdTokens === undefined ? {} : { thresholdTokens },
    ...resolveRetention(override ?? {}, inheritedRetention),
    summarizationProvider: override?.summarizationProvider ?? config.summarizationProvider,
    summarizationModel: override?.summarizationModel ?? config.summarizationModel,
    ...summaryEffort(override?.summarizationReasoningEffort ?? inheritedEffort),
    maxTokens: override?.maxTokens ?? config.maxTokens,
    compactionRetries: override?.compactionRetries ?? config.compactionRetries,
    failureBackoffRatio: override?.failureBackoffRatio ?? config.failureBackoffRatio,
    maxOverflowRetries: override?.maxOverflowRetries ?? config.maxOverflowRetries,
    pruneUnderPressure: override?.pruneUnderPressure ?? config.pruneUnderPressure,
    summaryInput: override?.summaryInput ?? config.summaryInput,
    userMessageChars: override?.userMessageChars ?? config.userMessageChars,
  })
}

/**
 * Scale one routed policy into concrete token budgets for its model capacity.
 * @param policy - merged policy for the exact routed target.
 * @param contextWindow - positive adapter-owned capacity for that target.
 * @returns detached immutable pressure and retention budgets.
 */
export function resolveCompactSpec(
  policy: ResolvedTargetPolicy,
  contextWindow: number,
): ResolvedCompactSpec {
  const targetKey = `${policy.target.provider}/${policy.target.model}`
  if (!Number.isInteger(contextWindow) || contextWindow <= 0) {
    throw new TargetPressureConfigError(
      targetKey,
      `BasicCompactionConfig: contextWindow (${contextWindow}) must be a positive integer`,
    )
  }
  const thresholdTokens = Math.min(
    policy.thresholdTokens ?? Number.POSITIVE_INFINITY,
    Math.floor(contextWindow * policy.thresholdRatio),
  )
  // Below the ratio's point a fraction of the whole window could be longer than
  // the threshold, so it is taken of the window whose ratio the threshold is.
  const scaledWindow = Math.min(contextWindow, (policy.thresholdTokens ?? Number.POSITIVE_INFINITY) / policy.thresholdRatio)
  const retainTokens = policy.retainTokens === undefined
    ? Math.floor(scaledWindow * policy.retainRatio)
    : policy.retainTokens
  if (retainTokens >= thresholdTokens) {
    throw new TargetPressureConfigError(
      targetKey,
      `BasicCompactionConfig: ${policy.target.provider}/${policy.target.model} retainTokens `
      + `(${retainTokens}) must be less than threshold tokens ${thresholdTokens}`,
    )
  }
  return deepFreeze({
    target: { ...policy.target },
    contextWindow,
    thresholdRatio: policy.thresholdRatio,
    thresholdTokens,
    retainTokens,
    summarizationProvider: policy.summarizationProvider,
    summarizationModel: policy.summarizationModel,
    ...summaryEffort(policy.summarizationReasoningEffort),
    maxTokens: policy.maxTokens,
    compactionRetries: policy.compactionRetries,
    failureBackoffTokens: Math.floor(contextWindow * policy.failureBackoffRatio),
    maxOverflowRetries: policy.maxOverflowRetries,
    pruneUnderPressure: policy.pruneUnderPressure,
    summaryInput: policy.summaryInput,
    userMessageChars: policy.userMessageChars,
  })
}

/** The summary request's effort as a resolved field; the empty id leaves it to the route's default. */
function summaryEffort(effort: string | undefined): { summarizationReasoningEffort?: ReasoningEffortId } {
  return effort === undefined || effort.length === 0
    ? {}
    : { summarizationReasoningEffort: ReasoningEffortId(effort) }
}

/** Choose an explicit retention form or inherit the already-resolved fallback. */
function resolveRetention(
  config: CompactionPolicyConfig,
  fallback: ResolvedRetention,
): ResolvedRetention {
  if (config.retainTokens !== undefined) return { retainTokens: config.retainTokens }
  if (config.retainRatio !== undefined) return { retainRatio: config.retainRatio }
  return fallback
}

/**
 * Reject a retention conflict that no model capacity can lift at plugin load:
 * two ratios, or two absolute numbers, whose threshold a window only lowers.
 */
function validateRetention(
  thresholdRatio: number,
  thresholdTokens: number | undefined,
  retention: ResolvedRetention,
  name: string,
): void {
  if (retention.retainRatio !== undefined && retention.retainRatio >= thresholdRatio) {
    throw new Error(
      `${name}: retainRatio (${retention.retainRatio}) must be less than `
      + `the resolved thresholdRatio (${thresholdRatio})`,
    )
  }
  if (retention.retainTokens !== undefined && thresholdTokens !== undefined
    && retention.retainTokens >= thresholdTokens) {
    throw new Error(
      `${name}: retainTokens (${retention.retainTokens}) must be less than `
      + `the resolved thresholdTokens (${thresholdTokens})`,
    )
  }
}

/** Validate, detach, and reject duplicate exact-target policies. */
function resolveModelPolicies(configured: unknown): ModelCompactPolicyConfig[] {
  if (configured === undefined) return []
  if (!Array.isArray(configured)) {
    throw new Error('BasicCompactionConfig: modelPolicies must be an array')
  }
  const seen = new Set<string>()
  return configured.map((source: unknown, index) => {
    const name = `BasicCompactionConfig: modelPolicies[${index}]`
    assertModelPolicy(source, name)
    const key = `${source.provider}\u0000${source.model}`
    if (seen.has(key)) {
      throw new Error(
        `BasicCompactionConfig: duplicate model policy for ${source.provider}/${source.model}`,
      )
    }
    seen.add(key)
    return { ...source }
  })
}

/** Validate one untrusted exact-target override and narrow its public type. */
function assertModelPolicy(
  source: unknown,
  name: string,
): asserts source is ModelCompactPolicyConfig {
  if (!isUnknownRecord(source)) throw new Error(`${name} must be an object`)
  validateKeys(source, MODEL_POLICY_KEYS, name)
  assertNonEmptyString(`${name}.provider`, source.provider)
  assertNonEmptyString(`${name}.model`, source.model)
  validatePolicy(source, name)
}

/** Validate the fields common to defaults and exact-target partial overrides. */
function validatePolicy(
  config: CompactionPolicyConfig | Record<string, unknown>,
  name: string,
): void {
  const thresholdRatio = config.thresholdRatio
  const retainRatio = config.retainRatio
  const retainTokens = config.retainTokens
  const maxTokens = config.maxTokens
  const compactionRetries = config.compactionRetries
  const maxOverflowRetries = config.maxOverflowRetries
  const { thresholdTokens, pruneUnderPressure, summaryInput, userMessageChars, failureBackoffRatio } = config
  if (thresholdRatio !== undefined) assertRatio(`${name}.thresholdRatio`, thresholdRatio)
  if (thresholdTokens !== undefined) assertPositiveInteger(`${name}.thresholdTokens`, thresholdTokens)
  if (retainRatio !== undefined) assertRatio(`${name}.retainRatio`, retainRatio)
  if (retainTokens !== undefined) assertNonNegativeInteger(`${name}.retainTokens`, retainTokens)
  if (retainRatio !== undefined && retainTokens !== undefined) {
    throw new Error(`${name}: retainRatio and retainTokens are mutually exclusive`)
  }
  if (maxTokens !== undefined) assertPositiveInteger(`${name}.maxTokens`, maxTokens)
  if (compactionRetries !== undefined) {
    assertNonNegativeInteger(`${name}.compactionRetries`, compactionRetries)
  }
  if (failureBackoffRatio !== undefined && failureBackoffRatio !== 0) {
    assertRatio(`${name}.failureBackoffRatio`, failureBackoffRatio)
  }
  if (maxOverflowRetries !== undefined) {
    assertNonNegativeInteger(`${name}.maxOverflowRetries`, maxOverflowRetries)
  }
  if (pruneUnderPressure !== undefined && typeof pruneUnderPressure !== 'boolean') {
    throw new Error(`${name}.pruneUnderPressure must be a boolean`)
  }
  if (summaryInput !== undefined && !SUMMARY_INPUTS.some(input => input === summaryInput)) {
    throw new Error(`${name}.summaryInput must be one of ${SUMMARY_INPUTS.join(', ')}`)
  }
  if (userMessageChars !== undefined) {
    assertNonNegativeInteger(`${name}.userMessageChars`, userMessageChars)
  }

  validateSummarizationTarget(config, name)
}

/** Require one scope to omit, clear, or replace the summary provider and model as a pair; the effort stands alone. */
function validateSummarizationTarget(
  config: CompactionPolicyConfig | Record<string, unknown>,
  name: string,
): void {
  const provider = config.summarizationProvider
  const model = config.summarizationModel
  if (provider !== undefined && typeof provider !== 'string') {
    throw new Error(`${name}.summarizationProvider must be a string`)
  }
  if (model !== undefined && typeof model !== 'string') {
    throw new Error(`${name}.summarizationModel must be a string`)
  }
  const effort = config.summarizationReasoningEffort
  if (effort !== undefined && typeof effort !== 'string') {
    throw new Error(`${name}.summarizationReasoningEffort must be a string`)
  }
  if (provider === undefined && model === undefined) return
  if (provider === undefined || model === undefined
    || (provider.length === 0) !== (model.length === 0)) {
    throw new Error(
      `${name}: summarizationProvider and summarizationModel must be set together `
      + 'as an empty or non-empty pair',
    )
  }
}

/** Reject stale or misspelled keys before defaults can hide them. */
function validateKeys(config: object, keys: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(config)) {
    if (!keys.has(key)) throw new Error(`${name}: unknown key "${key}"`)
  }
}

function isUnknownRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function assertNonEmptyString(name: string, value: unknown): asserts value is string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${name} must be a non-empty string`)
  }
}

function assertPositiveInteger(name: string, value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} (${String(value)}) must be a positive integer`)
  }
}

function assertNonNegativeInteger(name: string, value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error(`${name} (${String(value)}) must be a non-negative integer`)
  }
}

function assertRatio(name: string, value: unknown): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 1) {
    throw new Error(`${name} (${String(value)}) must be a number in (0, 1]`)
  }
}
