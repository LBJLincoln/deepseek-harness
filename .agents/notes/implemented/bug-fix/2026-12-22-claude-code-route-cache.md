# Agent Note: What the Claude Code route writes into the prompt cache again

Status: implemented

English | [中文](2026-12-22-claude-code-route-cache.zh.md)

## Problem

In a build round of 2026-12-22 three sessions of the `claude-code` profile had, after 21 to 23 requests each, cost between a quarter and seven tenths more than Claude Code on the same tasks. Their session logs show steps that read 10,695 tokens from the cache, the system prompt and the tools, and wrote the whole conversation again, 72,000 to 153,000 tokens at 8 US dollars per million. There were four causes.

- **The window.** The profile declared 200,000 tokens for its models, so [`dsh-compaction-basic`](../../../../packages/compaction/compaction-basic/README.md) acted at 160,000. The installation reports 1,000,000 for each of them, and Claude Code went to 286,000 tokens at the same price.
- **The trimming.** Under pressure the tool-result pruner ran first. It rewrote results the token meter prices at 4,000 to 22,000 tokens, and the changed prefix made the route start a new product session, which wrote everything that was left. A summary followed a few steps later anyway.
- **The summary request.** It runs under a purpose of its own, so it had a product session of its own and wrote the replaced range a second time: 33,000 to 64,000 tokens, 0.37 to 0.67 US dollars each.
- **The pictures.** The service looks a stored conversation up over a limited number of content blocks. A step with eight pictures adds 25, and lost the conversation in both steps that had eight.

The checkpoint also replaced the user's own message, the task of about 9,000 characters, by the summary's account of it.

## Decision

**The route uses the window the installation reports.** Every result names the window of the model that answered. The adapter keeps it per catalog entry and answering model and resolves the smallest one, because the seam asks without naming a session and a declined session can go on with another model. The agent loop resolves the window for each step and logs a changed one as `request/context`; nothing in the token meter or the compaction policy had to learn about it. The profile declares the numbers the installation reports, which count until the first answer.

**The point of compaction is a separate number.** `thresholdTokens` is an absolute one, with `thresholdRatio` of the window as the upper limit. A retained fraction is taken of the window whose ratio the point is, because 0.16 of 1,000,000 tokens would be more than most points. The profile compacts at 400,000 tokens, and at 90,000 for the model whose prices rise fivefold above 100,000.

**One cut, late, with a cheap summary.** The profile sets `pruneUnderPressure: false` and `summaryInput: conversation`. The route lets an auxiliary request that continues the conversation resume the conversation's product session without adding its turn, under the same digest check as an ordinary step.

**The installation never summarizes on its own.** It does so near a limit that the operator's environment can lower, and the product session would then hold less than the harness log. The route switches that off for every query and codes the installation's refusal of a conversation that is too long as `CONTEXT_WINDOW_EXCEEDED`.

**A message with many pictures is stored in stages.** Queries that are not kept send its beginning first and are interrupted when the answer begins. The message is laid out as before. Each stage lies at most 19 blocks behind the one before, as the documentation of the model API states the reach, although the service still found 22.

**The route scales a picture that is too large for the model.** The installed program would choose the same size. It would also add a line about it behind the message, in a query that is not kept too, so a stored beginning ended in that line and was never found: with eight large screenshots every stage wrote the conversation once more. The route states both sizes in a line of its own instead, behind the picture.

**A checkpoint keeps the user's messages word for word**, on every route, up to `userMessageChars` and never more than a quarter of what it replaces. They are found through the log, so later compactions do not wear them down. A long first message and the later ones have half of that room each: the text says that the messages are right where the summary differs, which must not hold for a task without the messages that changed it.

## The policy, from the recorded sessions

Nine recorded sessions with 187 steps were replayed with the prices of the route, in US dollars per million tokens: input 4, output 20, cache read 0.2, cache write 8. The replay takes 2.15 characters per token, measured in these logs, drops the thinking that a new product session does not get, and charges 12,000 tokens and one step for what an agent reads again after a cut, where the logs show 700 to 20,000. The second column repeats the steps of each session to four times its length, because no recorded session reaches a late cut.

| Policy | Recorded: USD | Cuts | Four times as long: USD | Cuts |
|---|---|---|---|---|
| Trim, then summarize, at 160,000 | 46.60 | 15 | 297.76 | 189 |
| The same at 80% of the reported window | 34.38 | 0 | 163.65 | 3 |
| Never cut | 34.38 | 0 | 154.66 | 0 |
| One summary at 160,000, request on its own | 40.47 | 6 | 177.24 | 44 |
| One summary at 400,000, request on its own | 34.38 | 0 | 161.54 | 10 |
| One summary at 160,000, request continues the session | 37.15 | 6 | 150.33 | 44 |
| One summary at 200,000, request continues the session | 35.69 | 4 | 144.56 | 31 |
| One summary at 300,000, request continues the session | 34.98 | 1 | 141.77 | 17 |
| **One summary at 400,000, request continues the session** | **34.38** | **0** | **142.98** | **10** |
| One summary at 500,000, request continues the session | 34.38 | 0 | 144.02 | 6 |
| One summary at 800,000, request continues the session | 34.38 | 0 | 151.72 | 3 |

The replay prices the first row 5% above what the recorded sessions cost. A summary that does not read the cache is worse than no cut at all. Among the cheap ones the total is flat between 200,000 and 500,000, so the choice there is about how often an agent forgets: 400,000 needs a third of the cuts of 200,000.

For the model with the price step the same replay gives 4.50 US dollars for the old policy, 3.27 for a cut at 400,000, 2.42 at 160,000, and 1.10 at 90,000, with 21 cuts in 187 steps. That is a choice for money over memory at a price of less than a cent per step; a deployment that prefers memory raises the number.

## Alternatives considered

**Trim only when it brings the conversation below a much lower mark.** The remaining conversation is written again either way. A trim that goes deep enough to pay for that removes what the next steps read, without the account of it that a summary leaves.

**A cache marker of the route's own on the first block of a long message.** The program passes one on. It also keeps it in the product session and sends it with every later request, and the model API takes four markers per request, of which the program uses three. The second such step of a session would be refused.

**All pictures behind one text that names their places.** This saves the text blocks between them and not the installation's line about each, so eight pictures fit and twenty do not. The model would have to match pictures to results by number.

**The pictures inside a `document` block.** It counts as one block and gets no lines. The program does not scale pictures inside it, so a tall screenshot would exceed the model API's limits, and a program between the route and the installation that passes text and pictures only would refuse it.

**Results as native tool results.** The installation asks for them while its query runs, before the harness has executed the call. Holding each query open until then would give the exact form Claude Code uses, for one process per running step of every session. It remains the way to end both the stages and the fixed sentence each call is answered with.

**The window of the session's own model.** That needs a session in `resolveModelInfo`. All models the installation changes to today report the same window, so the smallest one is the right one.

## Consequences

A step with more than four or five pictures costs one more short request for about every nine of them. More than eighteen pictures in one step, and many of them in the first step after the model changed, can still lose the conversation.

The usage of a stage is in the step's replay state and in the result of its own query. It is neither in the step's usage nor in the bill the program writes into later results of that product session, because the session does not hold the query. Whoever holds the requests against that bill has to leave these queries out.

A summary request writes the tool results that arrived since the last step into the cache, and the next step writes them once more behind the checkpoint.

Sessions grow longer than before. That costs a fifth of a US dollar per million tokens and step, and lets the agent work from what it has read.

## Verification

On the service, through a door that counts every request, with the profile as built:

- Eight pictures in one step behind 57,000 tokens: the profile without this change read 10,696 tokens and wrote 53,667; with it the stage read 56,853 and wrote 7,070, and the step read 63,923 and wrote 421. The same with the larger model: 63,676 read and 405 written. The answers named the number in each picture.
- Eight screenshots longer than 2,000 pixels behind 34,000 tokens: the stage read 34,189 tokens and wrote 22,555, and the step read 56,744 and wrote 476. Without the scaling in the route the stage wrote 45,991 tokens and the step 46,402, which made the run cost 1.6 times what it cost without stages.
- Two texts and pictures in turn, resumed with 17 to 22 new blocks: the conversation was found in 48 of 48 requests, with 23 or 25 in 8 of 16.
- A session configured with a window of 200,000 went to 290,636 tokens without a cut, and its log holds `request/context` with 200,000 and from the second step on with 1,000,000.
- With a cut forced at 50,000 the summary request read 56,799 tokens and wrote 23,164, and the user's message stood in the second checkpoint as it was written.

`tests/stand-in-model.e2e.ts` of the route reads the stages, with pictures shown at their own size and with scaled ones, the summary request, the reported window, and the refusal at the limit from the requests of the installed program. The unit tests of both packages cover the policy fields, the fitting of the user's messages, and every branch of the stages; `claude-code.spec.ts` pins the composed policy, and the `compaction-recovery` snapshot the checkpoint an agent receives.
