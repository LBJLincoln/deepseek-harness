# Stop compaction livelocks from burning tokens

The harness must detect a session that keeps compacting without making progress, and stop it before it burns the budget.

A paper published on 2026-12-17 (arXiv 2612.29384, "compaction livelock") reproduced token-burning compaction loops in six agent harnesses: one run sent 132 million input tokens while doing no useful work. DeepSeek Harness was not among the harnesses tested, so we do not know whether it is affected.

Add a guard in the loop-hygiene family that counts consecutive compactions without an intervening tool result or assistant progress, and ends the session with a readable reason once a configurable limit is reached. Write a scripted-controller test that drives repeated compaction and shows the guard stops the session, and a test that a normal long session with occasional compaction is not stopped.
