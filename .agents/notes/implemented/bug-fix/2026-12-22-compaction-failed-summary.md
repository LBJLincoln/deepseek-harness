# Agent Note: A summary that only thinks, and what a failed compaction does next

Status: implemented

English | [中文](2026-12-22-compaction-failed-summary.zh.md)

## Problem

A long engineering task ran on a route whose model thinks at its highest level. When the conversation reached the threshold, [`dsh-compaction-basic`](../../../../packages/compaction/compaction-basic/README.md) asked for a summary at the same level, because a summary request had no effort of its own and the route applied its default. The model spent the whole cap of 32,000 output tokens on reasoning and returned no text.

The agent went on without a checkpoint, as intended. The next step was above the threshold as well, so the listener asked again, with the same result. Two attempts cost 0.91 US dollars and four and a half minutes each before the run was stopped. Nothing would have ended the repetition before the provider refused the conversation.

## Decision

**The summary request has an effort of its own.** `summarizationReasoningEffort` holds an id the adapter offers for the model that writes the summary, and the empty default leaves the route its own. The effort belongs to the writer: a model policy that names another summary provider and model does not inherit it, since the id may not exist there. `compaction/summary` records the requested effort beside the cap, so the request can still be reconstructed from the log.

**A failed compaction under pressure waits.** The next attempt comes when the conversation has grown by `failureBackoffRatio` of the routed window, 0.05 by default. With the default threshold of 0.8 that leaves four attempts before the window is full, where there had been one per step. The wait is measured in tokens and not in time or steps, because the pressure is measured in tokens too. It ends early when the routed model changes, and when the pressure is gone, whoever relieved it. A cancelled attempt starts no wait, and overflow recovery never waits.

**The failure names the remedy.** A summary that ends at the cap with reasoning and no text reports both settings that can change this, the effort and `maxTokens`. A cap that cuts off a text is reported as before.

## Alternatives considered

**A lower effort chosen by the harness.** Efforts are opaque ids in an order the adapter prefers for display, so the harness cannot tell which of two is lower. A fixed id would be refused by models that do not offer it.

**No reasoning for every summary.** An adapter could switch it off for the `compaction` purpose. Some models cannot, and whether a summary is worse without any reasoning has not been measured here. The setting leaves that to the deployment.

**A higher cap.** The model of this run was given 32,000 tokens and used all of them.

**Give up after a number of failures.** A provider that is unreachable for a minute would then end compaction for the whole session.

**Remember the failure in the log.** It would survive a restart. The attempt is in the log already, with its error, and one more attempt after a restart is wanted, because a restart is often how the cause was removed.

## Consequences

A deployment that thinks at the highest level has to set the effort to get summaries at all; the message says so after the first failure. An id the model does not offer fails at the first summary and not at load, because model metadata is resolved per route.

After a failure that was only temporary, the conversation grows by up to a twentieth of the window before the next attempt.

## Verification

The same agent ran with a second provider row at medium effort for its summaries, which is what the setting now does without a second row: five of them took five seconds and 2 to 7 US cents each.

The unit tests cover the effort in the request, in the result and in the log event, its inheritance, both messages at the cap, and the wait: the distance between attempts, no wait at zero, another model, a cancelled attempt, and relief by overflow recovery. The `compaction-recovery` snapshot asks for a summary with reasoning off on a route that defaults to high, and pins the recorded effort. A failed summary cannot be replayed there, because the log keeps its error and not its output.
