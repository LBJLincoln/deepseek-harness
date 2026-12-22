# Agent Note: A session stays on the model that answers for a declined one

Status: implemented

English | [中文](2026-12-22-stay-on-the-model-that-answers.zh.md)

## Problem

[`dsh-llm-claude-code`](../../../../packages/llm/llm-claude-code/README.md) runs each step as one query, and each query is one process of the operator's installation. When a model declines a request, the installation asks it once more with a note of its own, then has another model answer, and asks that other model for the rest of its process. Claude Code keeps one process per session, so there the change lasts for the session. On this route it lasted for one step: the next query asked the configured model again, which read the whole conversation and declined again. In a recorded run of 19 model requests, 12 went to the model that declined and returned no output; they cost 2.22 of the run's 3.00 usd. The user could not see it, because an answer's `model` is the catalog id.

The same queries showed two more defects. What a model publishes before it declines, text and complete tool calls, was joined with the response that replaced it, so the agent loop could run a call the installation had retracted. And a request that every model declined failed as `TRANSPORT`, which the default retry policy repeats.

## Decision

**The installation's report is the signal.** [`reportedModelSwitch`](../../../../packages/llm/llm-claude-code/src/model-switch.ts) reads one message only: `system` with subtype `model_refusal_fallback`, direction `retry`, and a `scope` other than `local`, which the installation sends for an answer beside the main conversation that leaves the session's model as it is. An overloaded or unavailable model is reported by another subtype, a rate limit by an event or a failed result, and none of them changes the model. `scope`, and the `refused_message_id` used below, are newer than the pinned SDK's types.

**The session log is the memory.** The session event `request/model-switch { provider, model, from, to, reason }` records one change. The route appends it when the report arrives, before the answer, so the retry of a failed answer already asks the new model. Each request looks up the latest record of its provider and model id and asks that record's `to` in place of the catalog entry's `productModel`. `request/header` goes on naming the catalog id, because that is what the harness asked for. A report that names the model already in force appends nothing: a second request of the session can be under way when the first one is declined. A request that names no session keeps nothing.

**The user reads each change once.** [`dsh-headless`](../../../../packages/bundle/headless/README.md) prints one stderr line per record, and the [web conversation](../../../../packages/client/runtime/README.md#model-retry-projection) shows one notice per record above the answer the new model gave. Both give the installation's own words as the reason. The answer's adapter state gains `answeredBy`, so the log names the model behind every answer, changed or not.

**A declined response is no part of the answer, and the route never asks for it again.** `standingMessages` folds a query's messages into the ones that stand: it drops the response a `refused_message_id` names, the messages a report retracts, and the messages an answer supersedes. A result whose stop reason is `refusal` fails as `REFUSAL`, which the default retry policy does not repeat. The route adds no request of its own and rewords none.

## Alternatives considered

**Keep the change in the adapter's memory.** It needs no event, but a resumed session, a fork, and a restarted process would ask the declining model again, and no reader of the log could tell why another model answered.

**Read the model back from the last answer.** `answeredBy` is in the log, but a failed answer leaves none, compaction replaces the messages that carry it, and an answer by another model can also follow an outage, which must not change the session.

**Infer a refusal from token counts.** Requests without output tokens also come from failures and cancellations, and a count does not name the model to ask instead.

**Declare the event in the provider's package.** The runner that prints it would then depend on one provider, and another provider with the same behavior would need a second event. The event is in `dsh-session` beside `request/context`, which describes a route in provider-neutral terms as well.

**Print the notice from the adapter, or put it into the answer.** The adapter runs in one-shot, server, and automation processes and owns the output of none of them. Text in the answer returns to the model on the next step as its own words.

**Configure the second model from the start.** `productModel` already allows it, but it also moves the sessions the first model would have answered.

**Treat an outage the same way.** The installation returns to the first model on the turn after an outage. A lasting change would keep a session on another model because of a state that ends within minutes.

**Send the notice to ACP clients.** That server sends committed assistant text only. A notice in the same stream would read as the model's answer, and a separate update kind needs a client that asks for one. The provider's README names the gap.

## Consequences

A session pays for a declined request once: the installed program sends two requests to the model that declines and one to the model that answers, and every later step sends one. The first answer of the new model writes the conversation into that model's cache once. The session stays on the new model even where the first one would have answered, and a changed `productModel` does not reach a session that holds a record; a new session or another catalog id does. Each session finds out for itself, so a fresh subagent asks the configured model first.

The product session that later steps resume keeps the declined part and the installation's note about it, which the harness log does not hold. The session-event vocabulary grows by a type that is required on read, so an older build refuses a log that holds one instead of resuming it on the declining model.

The model travels to the installation in its `--model` option. A program between the route and the installation that replaces that option cancels the change: the record is in the log, and the first model is asked at every step.

## Verification

- `packages/llm/llm-claude-code/tests/model-switch.spec.ts`, `response.spec.ts`, and `adapter.spec.ts` pin which messages count as a change, the latest record per provider and model id, the model each later query asks, a session rebuilt from its log, the retry after a failed answer, a second change, two requests declined at once, the reports that must change nothing, the dropped text and calls, and `REFUSAL` outside the retryable codes.
- `packages/llm/llm-claude-code/tests/stand-in-model.e2e.ts` drives the installed program against a local model API with a temporary home directory and no key. After a refusal the next step asks the other model only; text and calls a model published before it declined do not reach the answer; an overloaded model is asked again and nothing is recorded. It skips itself on a host without the program.
- The headless snapshot scenario `model-switch` runs the shipped `claude-code` profile with a stand-in for the program: two queries, one record, one stderr line, and an answer that names the model the second query asked.
- The assembled web snapshot `model-switch-notice` boots the built client bundles over a session whose log holds a change and pins the notice's state, text, and place above the answer; `packages/client/ui-conversation/tests` pins the definition and the view.
