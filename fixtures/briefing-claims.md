# Client briefing: claims register

Every sentence of the Command Deck's client briefing (`/briefing`), rendered from `briefing.json` with its committed records as of 2026-12-21T21:31:25.575Z, with the source notes it cites; then every note with its computation and what it read. A sentence with no note of its own takes the notes of its paragraph or of the heading above it, as the Cited column states; `none` marks a sentence no note sources, such as a lead, a requirement or a statement of method, and no such sentence states a number. `pnpm run enterprise:briefing` writes this file with `briefing.json` and fails when the page holds a forbidden phrase or a sentence that states a number with no note.

## Claims

| # | Section | Sentence | Notes | Cited |
| --- | --- | --- | --- | --- |
| 1 | Cover | A pilot of an organisation of AI agents that changes a codebase through a ticket queue. | C.1 | paragraph |
| 2 | Cover | Each change is made in its own working copy, must pass the ticket’s own acceptance checks, is approved by a separate reviewer that reads the change but not the session that made it, and is pushed to the development branch as one attributable commit; continuous integration then runs on the branch. | C.1 | paragraph |
| 3 | Cover | Every step is recorded in the repository. | C.1 | sentence |
| 4 | Cover | Executive review: information, security and finance | none | none |
| 5 | Cover | LBJLincoln/deepseek-harness, branch claude/coding-agent-harness-u9l4gt | none | none |
| 6 | Cover | Every figure is computed from committed records or read from GitHub and carries a numbered source; what the records do not show is marked unknown | none | none |
| 7 | Where the pilot stands | What the pilot has delivered so far, counted only from recorded deliverables. | none | none |
| 8 | Where the pilot stands | Tickets shipped · 39 · 2 from work the operator started | 1.1, 1.2 | sentence |
| 9 | Where the pilot stands | Shipped with no human or supervisor step · 34 of 39 · started by the scheduler and pushed by the engine itself | 1.11 | sentence |
| 10 | Where the pilot stands | Shipped from scheduler-started cycles · 36 · from the 29 cycles the scheduler started | 1.3, 1.4 | sentence |
| 11 | Where the pilot stands | Cycles run · 31 · since 28 Sep 2026, 20:11 UTC | 1.5 | sentence |
| 12 | Where the pilot stands | Shipped commits CI tested alone · 0 of 39 · a Branch CI run on the exact commit | 1.6 | sentence |
| 13 | Where the pilot stands | Seats occupied · 79 · of 147 defined, by a recorded deliverable | 1.7, 1.8 | sentence |
| 14 | Where the pilot stands | Tickets open · 18 · in the queue | 1.9 | sentence |
| 15 | Where the pilot stands | A cycle script and a scheduler that starts it are in place. | 1.10 | sentence |
| 16 | Where the pilot stands | Every two hours, at 13 minutes past an even UTC hour, the scheduler starts one cycle: intake refills the queue when fewer than 8 tickets are open, a shift works the next 2 open tickets, the divisions that need no ticket run their functions on the new branch tip, and the roster, the deck and this briefing are regenerated. | 1.10 | paragraph |
| 17 | Where the pilot stands | The operator can also start a shift or a cycle by hand. | 1.10 | paragraph |
| 18 | Where the pilot stands | This is a pilot. | 1.11, 1.3 | paragraph |
| 19 | Where the pilot stands | The 39 tickets shipped so far came from shift 182951-78a6, started by the operator; cycle-20260929T001517Z, whose starter the records do not state; cycle-20260929T101300Z, started by the scheduler, whose push the supervisor completed (its ledger lines are recorded by the supervisor); cycle-20260929T121300Z, started by the scheduler; cycle-20260929T161300Z, started by the scheduler; cycle-20260929T221300Z, started by the scheduler; cycle-20261221T011300Z, started by the scheduler; cycle-20261221T021300Z, started by the scheduler; cycle-20261221T031300Z, started by the scheduler; cycle-20261221T051300Z, started by the scheduler; cycle-20261221T061300Z, started by the scheduler; cycle-20261221T071300Z, started by the scheduler; cycle-20261221T081300Z, started by the scheduler; cycle-20261221T091300Z, started by the scheduler; cycle-20261221T101300Z, started by the scheduler; cycle-20261221T131300Z, started by the scheduler; cycle-20261221T141300Z, started by the scheduler; cycle-20261221T161300Z, started by the scheduler; cycle-20261221T181300Z, started by the scheduler; cycle-20261221T191300Z, started by the scheduler; and cycle-20261221T201300Z, started by the scheduler. | 1.11 | sentence |
| 20 | Where the pilot stands | The scheduler has started 29 cycles, which shipped 36; 34 shipped tickets reached the branch with no operator or supervisor step. | 1.3 | sentence |
| 21 | Where the pilot stands | Section 3 sets out every unit of work. | 1.11, 1.3 | paragraph |
| 22 | Where the pilot stands | cycle-20260928T221301Z, started 28 Sep 2026, 22:13 UTC, worked 2 tickets and shipped 0: T-0001 and T-0022 were halted (no certificate after 3 rounds), with the doc-sync check failing. | 1.11 | sentence |
| 23 | Where the pilot stands | cycle-20260929T021318Z, started 29 Sep 2026, 02:13 UTC, worked 2 tickets and shipped 0: T-0005 and T-0023 were halted (the workspace install failed before any model ran). | 1.11 | sentence |
| 24 | Where the pilot stands | cycle-20260929T041300Z, started 29 Sep 2026, 04:13 UTC, worked 2 tickets and shipped 0: T-0007 and T-0024 were halted (the workspace install failed before any model ran). | 1.11 | sentence |
| 25 | Where the pilot stands | cycle-20260929T061300Z, started 29 Sep 2026, 06:13 UTC, worked 2 tickets and shipped 0: T-0008 and T-0025 were halted (the workspace install failed before any model ran). | 1.11 | sentence |
| 26 | Where the pilot stands | cycle-20260929T081300Z, started 29 Sep 2026, 08:13 UTC, worked 2 tickets and shipped 0: T-0014 and T-0016 were halted (the session budget ran out; the acceptance checks failed over the assembled tree), with the coverage check failing. | 1.11 | sentence |
| 27 | Where the pilot stands | cycle-20260929T101300Z, started 29 Sep 2026, 10:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 28 | Where the pilot stands | cycle-20260929T121300Z, started 29 Sep 2026, 12:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 29 | Where the pilot stands | cycle-20260929T141300Z, started 29 Sep 2026, 14:13 UTC, worked 2 tickets and shipped 0: T-0006 and T-0026 were halted (abandoned in the container reset). | 1.11 | sentence |
| 30 | Where the pilot stands | cycle-20260929T161300Z, started 29 Sep 2026, 16:13 UTC, worked 4 tickets and shipped 2: T-0006 and T-0026 were halted (abandoned in the container reset). | 1.11 | sentence |
| 31 | Where the pilot stands | cycle-20260929T201301Z, started 29 Sep 2026, 20:13 UTC, worked 2 tickets and shipped 0: T-0015 and T-0028 were halted (the assembled tree 42ad225c2710e990f4471fcb86e75eb6a4ba87a3 is not the…). | 1.11 | sentence |
| 32 | Where the pilot stands | cycle-20260929T221300Z, started 29 Sep 2026, 22:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 33 | Where the pilot stands | cycle-20260930T001300Z, started 30 Sep 2026, 00:13 UTC, has no record of its shift on the branch. | 1.11 | sentence |
| 34 | Where the pilot stands | cycle-20261221T011300Z, started 21 Dec 2026, 01:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 35 | Where the pilot stands | cycle-20261221T021300Z, started 21 Dec 2026, 02:13 UTC, worked 2 tickets and shipped 1: T-0002 was stopped (rejected by review). | 1.11 | sentence |
| 36 | Where the pilot stands | cycle-20261221T031300Z, started 21 Dec 2026, 03:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 37 | Where the pilot stands | cycle-20261221T041300Z, started 21 Dec 2026, 04:13 UTC, worked 2 tickets and shipped 0: T-0009 and T-0031 were halted (the workspace install failed before any model ran). | 1.11 | sentence |
| 38 | Where the pilot stands | cycle-20261221T051300Z, started 21 Dec 2026, 05:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 39 | Where the pilot stands | cycle-20261221T061300Z, started 21 Dec 2026, 06:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 40 | Where the pilot stands | cycle-20261221T071300Z, started 21 Dec 2026, 07:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 41 | Where the pilot stands | cycle-20261221T081300Z, started 21 Dec 2026, 08:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 42 | Where the pilot stands | cycle-20261221T091300Z, started 21 Dec 2026, 09:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 43 | Where the pilot stands | cycle-20261221T101300Z, started 21 Dec 2026, 10:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 44 | Where the pilot stands | cycle-20261221T121300Z, started 21 Dec 2026, 12:13 UTC, worked 2 tickets and shipped 0: T-0036 and T-0037 were halted (the workspace install failed before any model ran). | 1.11 | sentence |
| 45 | Where the pilot stands | cycle-20261221T131300Z, started 21 Dec 2026, 13:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 46 | Where the pilot stands | cycle-20261221T141300Z, started 21 Dec 2026, 14:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 47 | Where the pilot stands | cycle-20261221T161300Z, started 21 Dec 2026, 16:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 48 | Where the pilot stands | cycle-20261221T181300Z, started 21 Dec 2026, 18:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 49 | Where the pilot stands | cycle-20261221T191300Z, started 21 Dec 2026, 19:13 UTC, worked 2 tickets and shipped 1: T-0056 was halted (no certificate after 3 rounds), with the coverage-bench check failing. | 1.11 | sentence |
| 50 | Where the pilot stands | cycle-20261221T201300Z, started 21 Dec 2026, 20:13 UTC, worked 2 tickets and shipped 2. | 1.11 | sentence |
| 51 | Where the pilot stands | T-0007 reached the branch by the operator’s hand: all three of the engine’s push rounds were refused because the branch tip moved, and the operator cherry-picked the assembled commit from the kept clone at 06:45 UTC on 29 Sep, after re-running its acceptance checks; a second commit then pointed its ledger line at the commit the branch carries. | 1.12 | sentence |
| 52 | The operating model | Every seat is a role grounded in a real part of this repository. | 2.1 | sentence |
| 53 | The operating model | A person owns the queue policy, the schedule and the branch; the agents work inside those limits. | 2.2 | sentence |
| 54 | The operating model | A seat is a defined role: a package steward, a verification gate, a CI judge, a review department. | 2.2 | paragraph |
| 55 | The operating model | It counts as occupied only when a recorded deliverable names it — a session, a ledger line, a CI verdict — and never by its definition alone. | 2.2 | paragraph |
| 56 | The operating model | The tags show how each division receives work. | 2.2 | sentence |
| 57 | The operating model | Operator · a person · Owns the queue policy, the schedule and the branch · Starts shifts and cycles by hand; the scheduler starts the rest | 2.1 | heading |
| 58 | The operating model | The cycle · every two hours · Intake → shift → functions → roster and deck · Started by the scheduler at 13 minutes past every even UTC hour, or by the operator | 2.1 | heading |
| 59 | The operating model | Harness Core · Stewards the product API spine: session, prompt assembly, tools, agent, the agent loop, LLM routing, and subagent delegation. · 24 seats · Tickets | 2.1 | heading |
| 60 | The operating model | Proving Ground · Operates the harness against real bench scenarios recorded under examples/headless-agent/tests. · 12 seats · Bench runs | 2.1 | heading |
| 61 | The operating model | Verification · Runs the verify-* scripts that gate changed source before it ships. · 14 seats · Cycle function: gates | 2.1 | heading |
| 62 | The operating model | Judging · Decides pass or fail at each named CI gate. · 11 seats · Cycle function: CI verdicts | 2.1 | heading |
| 63 | The operating model | Curation & Data · Curates the Agent Note corpus and fixture datasets, and keeps score of usage for the observatory. · 8 seats · Cycle function: scoreboard · Tickets | 2.1 | heading |
| 64 | The operating model | Program Departments · Coordinates cross-cutting package groups as departments of one program. · 10 seats · Intake · Tickets | 2.1 | heading |
| 65 | The operating model | Code Safety · Reviews target repositories for secrets, injection, access, data, dependency, and platform risk, per language. · 43 seats · Reviews on request | 2.1 | heading |
| 66 | The operating model | Knowledge · Keeps the repository's reusable skills current and discoverable. · 11 seats · Tickets | 2.1 | heading |
| 67 | The operating model | Governance · Owns process standards: labels, stacking, dependencies, vendoring, licensing, and translation pairing. · 8 seats · Tickets | 2.1 | heading |
| 68 | The operating model | Observatory · Watches session telemetry, token spend, and query surfaces across runs. · 6 seats · Cycle function: telemetry | 2.1 | heading |
| 69 | The operating model | Each step is performed by a different actor and leaves its own record, so the path of any change can be read back from the repository. | 2.3 | heading |
| 70 | The operating model | Continuous integration runs after the push; it reports on the branch and does not gate the change. | 2.3 | heading |
| 71 | The operating model | Intake · Program Departments coordinators · Propose tickets for their package groups when fewer than 8 are open; admission files only tickets whose checks fail on the branch tip. · data/​enterprise/​intake/​<run>/​ | 2.3 | heading |
| 72 | The operating model | Queue · The ticket file · Names the seat, the paths the change may touch, the acceptance commands and the budget. · data/​enterprise/​tickets/​T-nnnn.json | 2.3 | heading |
| 73 | The operating model | Shift · The seat’s department · Implements the ticket in its own worktree of a fresh clone of the branch. · Session log per department | 2.3 | heading |
| 74 | The operating model | Acceptance · The engine · Runs the ticket’s commands and its own checks: committed, inside scope, clean whitespace, documentation pairing. · Ledger line: checks | 2.3 | heading |
| 75 | The operating model | Blind review · An independent session · No parent and an empty directory, and no tools since the second shift; reads the diff, the commit messages and the check output, then approves or rejects. · Review session log; ledger: review | 2.3 | heading |
| 76 | The operating model | Assembly · The engine · Squashes each approved ticket into one commit on the base, checks the tree against the certified merge, and re-runs the acceptance. · Commit naming shift, ticket, seat, sessions | 2.3 | heading |
| 77 | The operating model | Push, then CI · The engine, then GitHub · One fast-forward push of the commits with the ledger lines; Branch CI then runs its static, coverage and snapshot lanes on the pushed tip, after the change is on the branch. · Shift record; GitHub Actions run | 2.3 | heading |
| 78 | The operating model | Functions · Verification, Judging, Observatory, Curation · Run the gates on the new tip, read the CI verdicts, fold telemetry and the scoreboard; the roster and this briefing are regenerated. · Ledger function lines | 2.3 | heading |
| 79 | The pilot record | Every unit of work so far, what it shipped, and what continuous integration said about it. | none | none |
| 80 | The pilot record | A unit is one run of the cycle script, or one shift the operator started outside any cycle. | 3.1 | heading |
| 81 | The pilot record | The note on each “started by” gives its evidence: the cycle’s own record when it states its starter, else the scheduler’s own log as the live capture keeps it, or when the scripts reached the branch. | 3.1 | heading |
| 82 | The pilot record | “Lost” counts tickets a shift took on that no ledger line records. | 3.1 | heading |
| 83 | The pilot record | Shift 28 Sep 2026, 17:19 UTC · 171951-516d \| Operator \| 2 \| 0 \| 2: T-0012 and T-0019 \| 0 \| nothing shipped \| unknown | 3.2 | sentence |
| 84 | The pilot record | Shift 28 Sep 2026, 18:29 UTC · 182951-78a6 \| Operator \| 2 \| 2: T-0012 and T-0019 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: ✕ failed \| 1,523,167 | 3.3 | sentence |
| 85 | The pilot record | Cycle 28 Sep 2026, 20:11 UTC · cycle-20260928T201148Z · No end on the branch \| Operator \| 2 \| 0 \| 2: T-0001 and T-0005 \| 0 \| nothing shipped \| unknown | 3.4 | sentence |
| 86 | The pilot record | Cycle 28 Sep 2026, 22:13 UTC · cycle-20260928T221301Z \| Scheduler \| 2 \| 0 \| 2: T-0001 and T-0022; doc-sync failed \| 0 \| nothing shipped \| 633,783 | 3.5 | sentence |
| 87 | The pilot record | Cycle 29 Sep 2026, 00:15 UTC · cycle-20260929T001517Z \| Unknown \| 2 \| 1: T-0007 \| 1: T-0023 \| 0 \| Exact commit: no run on it · Verdict: ✕ failed \| 584,273 | 3.6 | sentence |
| 88 | The pilot record | Cycle 29 Sep 2026, 02:13 UTC · cycle-20260929T021318Z \| Scheduler \| 2 \| 0 \| 2: T-0005 and T-0023 \| 0 \| nothing shipped \| 0 | 3.7 | sentence |
| 89 | The pilot record | Cycle 29 Sep 2026, 04:13 UTC · cycle-20260929T041300Z \| Scheduler \| 2 \| 0 \| 2: T-0007 and T-0024 \| 0 \| nothing shipped \| 0 | 3.8 | sentence |
| 90 | The pilot record | Cycle 29 Sep 2026, 06:13 UTC · cycle-20260929T061300Z \| Scheduler \| 2 \| 0 \| 2: T-0008 and T-0025 \| 0 \| nothing shipped \| 0 | 3.9 | sentence |
| 91 | The pilot record | Cycle 29 Sep 2026, 08:13 UTC · cycle-20260929T081300Z \| Scheduler \| 2 \| 0 \| 2: T-0014 and T-0016; coverage failed \| 0 \| nothing shipped \| 765,135 | 3.10 | sentence |
| 92 | The pilot record | Cycle 29 Sep 2026, 10:13 UTC · cycle-20260929T101300Z \| Scheduler \| 2 \| 2: T-0020 and T-0021 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: ✓ passed \| 315,418 | 3.11 | sentence |
| 93 | The pilot record | Cycle 29 Sep 2026, 12:13 UTC · cycle-20260929T121300Z \| Scheduler \| 2 \| 2: T-0040 and T-0003 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: ✕ failed \| 1,588,444 | 3.12 | sentence |
| 94 | The pilot record | Cycle 29 Sep 2026, 14:13 UTC · cycle-20260929T141300Z · No end on the branch \| Scheduler \| 2 \| 0 \| 2: T-0006 and T-0026 \| 0 \| nothing shipped \| 0 | 3.13 | sentence |
| 95 | The pilot record | Cycle 29 Sep 2026, 16:13 UTC · cycle-20260929T161300Z \| Scheduler \| 4 \| 2: T-0011 and T-0027 \| 2: T-0006 and T-0026 \| 0 \| Exact commit: no run on either of 2 · Verdict: ✓ passed \| 295,833 | 3.14 | sentence |
| 96 | The pilot record | Cycle 29 Sep 2026, 20:13 UTC · cycle-20260929T201301Z \| Scheduler \| 2 \| 0 \| 2: T-0015 and T-0028 \| 0 \| nothing shipped \| 597,481 | 3.15 | sentence |
| 97 | The pilot record | Cycle 29 Sep 2026, 22:13 UTC · cycle-20260929T221300Z \| Scheduler \| 2 \| 2: T-0017 and T-0029 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: ✕ failed \| 2,526,971 | 3.16 | sentence |
| 98 | The pilot record | Cycle 30 Sep 2026, 00:13 UTC · cycle-20260930T001300Z \| Scheduler \| unknown \| 0 \| 0 \| unknown \| nothing shipped \| unknown | 3.17 | sentence |
| 99 | The pilot record | Cycle 21 Dec 2026, 01:13 UTC · cycle-20261221T011300Z \| Scheduler \| 2 \| 2: T-0042 and T-0041 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 847,328 | 3.18 | sentence |
| 100 | The pilot record | Cycle 21 Dec 2026, 02:13 UTC · cycle-20261221T021300Z \| Scheduler \| 2 \| 1: T-0043 \| 1: T-0002 \| 0 \| Exact commit: no run on it · Verdict: none yet \| 953,163 | 3.19 | sentence |
| 101 | The pilot record | Cycle 21 Dec 2026, 03:13 UTC · cycle-20261221T031300Z \| Scheduler \| 2 \| 2: T-0004 and T-0030 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 532,382 | 3.20 | sentence |
| 102 | The pilot record | Cycle 21 Dec 2026, 04:13 UTC · cycle-20261221T041300Z \| Scheduler \| 2 \| 0 \| 2: T-0009 and T-0031 \| 0 \| nothing shipped \| 0 | 3.21 | sentence |
| 103 | The pilot record | Cycle 21 Dec 2026, 05:13 UTC · cycle-20261221T051300Z \| Scheduler \| 2 \| 2: T-0044 and T-0010 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 481,728 | 3.22 | sentence |
| 104 | The pilot record | Cycle 21 Dec 2026, 06:13 UTC · cycle-20261221T061300Z \| Scheduler \| 2 \| 2: T-0045 and T-0046 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 478,825 | 3.23 | sentence |
| 105 | The pilot record | Cycle 21 Dec 2026, 07:13 UTC · cycle-20261221T071300Z \| Scheduler \| 2 \| 2: T-0047 and T-0013 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 1,391,727 | 3.24 | sentence |
| 106 | The pilot record | Cycle 21 Dec 2026, 08:13 UTC · cycle-20261221T081300Z \| Scheduler \| 2 \| 2: T-0018 and T-0032 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 535,415 | 3.25 | sentence |
| 107 | The pilot record | Cycle 21 Dec 2026, 09:13 UTC · cycle-20261221T091300Z \| Scheduler \| 2 \| 2: T-0048 and T-0033 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 948,084 | 3.26 | sentence |
| 108 | The pilot record | Cycle 21 Dec 2026, 10:13 UTC · cycle-20261221T101300Z \| Scheduler \| 2 \| 2: T-0034 and T-0035 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 415,669 | 3.27 | sentence |
| 109 | The pilot record | Cycle 21 Dec 2026, 12:13 UTC · cycle-20261221T121300Z \| Scheduler \| 2 \| 0 \| 2: T-0036 and T-0037 \| 0 \| nothing shipped \| 0 | 3.28 | sentence |
| 110 | The pilot record | Cycle 21 Dec 2026, 13:13 UTC · cycle-20261221T131300Z \| Scheduler \| 2 \| 2: T-0038 and T-0039 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 311,847 | 3.29 | sentence |
| 111 | The pilot record | Cycle 21 Dec 2026, 14:13 UTC · cycle-20261221T141300Z \| Scheduler \| 2 \| 2: T-0049 and T-0050 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 1,178,096 | 3.30 | sentence |
| 112 | The pilot record | Cycle 21 Dec 2026, 16:13 UTC · cycle-20261221T161300Z \| Scheduler \| 2 \| 2: T-0051 and T-0052 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 1,375,593 | 3.31 | sentence |
| 113 | The pilot record | Cycle 21 Dec 2026, 18:13 UTC · cycle-20261221T181300Z \| Scheduler \| 2 \| 2: T-0053 and T-0054 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 922,514 | 3.32 | sentence |
| 114 | The pilot record | Cycle 21 Dec 2026, 19:13 UTC · cycle-20261221T191300Z \| Scheduler \| 2 \| 1: T-0055 \| 1: T-0056; coverage-bench failed \| 0 \| Exact commit: no run on it · Verdict: none yet \| 952,357 | 3.33 | sentence |
| 115 | The pilot record | Cycle 21 Dec 2026, 20:13 UTC · cycle-20261221T201300Z · No end on the branch yet \| Scheduler \| 2 \| 2: T-0057 and T-0058 \| 0 \| 0 \| Exact commit: no run on either of 2 · Verdict: none yet \| 1,437,839 | 3.34 | sentence |
| 116 | The pilot record | cycle-20260930T001300Z: no record of its shift and no line from it is on the branch, so what it attempted and lost is unknown. | 3.1 | heading |
| 117 | The pilot record | T-0012 Drop the test-only supportedProtocols root export from dsh-llm-pi-ai \| Llm Pi Ai Steward \| 6 of 6 passed \| approve, no tool calls \| 1d6a5d343 \| 1,047,317 \| 9 min 7 s | 3.37 | heading |
| 118 | The pilot record | T-0019 Drop the test-only STRUCTURED_OUTPUT_INSTRUCTION root export from the in-process driver \| Subagent In Process Driver Steward \| 6 of 6 passed \| approve, no tool calls \| cfe0a75f7 \| 475,850 \| 6 min 16 s | 3.37 | heading |
| 119 | The pilot record | T-0007 Pin the documented error codes of the LLM provider directory and model discovery \| Llm Steward \| 7 of 7 passed \| approve, no tool calls \| cba8e4682 \| 338,500 \| 51 min 15 s | 3.37 | heading |
| 120 | The pilot record | T-0020 Self-skip the subagent search-permission cwd test when the process runs as root \| Subagent Steward \| 9 of 9 passed \| approve, no tool calls \| b157e0908 \| 202,038 \| 15 min 37 s | 3.37 | heading |
| 121 | The pilot record | T-0021 Self-skip the ACP search-permission cwd test when the process runs as root \| Subagent Acp Steward \| 9 of 9 passed \| approve, no tool calls \| a54154ce7 \| 113,380 \| 16 min 24 s | 3.37 | heading |
| 122 | The pilot record | T-0003 saveSelection() warns when no settings provider can retain the selection \| Agent Default Model Steward \| 9 of 9 passed \| approve, no tool calls \| e086cb101 \| 365,109 \| 19 min 51 s | 3.37 | heading |
| 123 | The pilot record | T-0040 Resolve cmd.exe and codex to absolute paths before the Codex provider spawns in the delegating workspace \| Subagent Codex Steward \| 10 of 10 passed \| approve, no tool calls \| ba3973e84 \| 1,223,335 \| 27 min 6 s | 3.37 | heading |
| 124 | The pilot record | T-0011 Pin that one pi-ai stream() call makes exactly one provider request on a retryable failure \| Llm Pi Ai Steward \| 8 of 8 passed \| approve, no tool calls \| 816997324 \| 174,226 \| 4 min 30 s | 3.37 | heading |
| 125 | The pilot record | T-0027 Drop the oxlint metadata overrides the installed manifests now answer \| Third-Party Notices Standard Author \| 11 of 11 passed \| approve, no tool calls \| b26f4b959 \| 121,607 \| 4 min 13 s | 3.37 | heading |
| 126 | The pilot record | T-0017 Reclassify the shipped external-agent bridge Agent Note as implemented \| Subagent Claude Code Steward \| 9 of 9 passed \| approve, no tool calls \| 84651be1b \| 2,215,923 \| 11 min 48 s | 3.37 | heading |
| 127 | The pilot record | T-0029 Drop the caller-less title parameter from WorkspaceRegistry.create \| Workspace Department Coordinator \| 11 of 11 passed \| approve, no tool calls \| 46d9a5746 \| 311,048 \| 17 min 14 s | 3.37 | heading |
| 128 | The pilot record | T-0041 Spawn the Claude Code batch shim through an absolute cmd.exe, not a bare name searched in the workspace \| Subagent Claude Code Steward \| 10 of 10 passed \| approve, no tool calls \| c7c51334d \| 396,354 \| 7 min 55 s | 3.37 | heading |
| 129 | The pilot record | T-0042 Mount the confining fs-sandbox backend in the Proving Ground bench config and test that write refuses a path outside the workspace \| Fixture Dataset Curator \| 10 of 10 passed \| approve, no tool calls \| 35b39deec \| 450,974 \| 5 min 14 s | 3.37 | heading |
| 130 | The pilot record | T-0043 Block a goal whose rounds keep compacting without tool or assistant progress \| Goal Department Coordinator \| 11 of 11 passed \| approve, no tool calls \| ec3b46541 \| 805,607 \| 13 min 30 s | 3.37 | heading |
| 131 | The pilot record | T-0004 Stop exporting DEFAULT_MAX_PARALLEL_TOOL_CALLS from the agent-loop package root \| Agent Loop Steward \| 8 of 8 passed \| approve, no tool calls \| 8a15f0aaa \| 358,572 \| 11 min 32 s | 3.37 | heading |
| 132 | The pilot record | T-0030 Name the archive verifier's focused test in the archive-agent-notes skill \| Dsh Archive Agent Notes Skill Keeper \| 10 of 10 passed \| approve, no tool calls \| 8c13c85b1 \| 173,810 \| 9 min 39 s | 3.37 | heading |
| 133 | The pilot record | T-0010 Stop exporting the DeepSeek adapter's default constants at the package root \| Llm Deepseek Steward \| 9 of 9 passed \| approve, no tool calls \| 315249a01 \| 290,446 \| 7 min 2 s | 3.37 | heading |
| 134 | The pilot record | T-0044 Move ui-workspace rows domain into top-level client files so WorkspaceBrowser stops importing a domain directly \| Client Department Coordinator \| 10 of 10 passed \| approve, no tool calls \| ed0ad65af \| 191,282 \| 3 min 14 s | 3.37 | heading |
| 135 | The pilot record | T-0045 Move the runtime Notifier into contract/ so workspaces/ stops importing sessions/ \| Client Department Coordinator \| 10 of 10 passed \| approve, no tool calls \| bd93bfbeb \| 248,005 \| 5 min 31 s | 3.37 | heading |
| 136 | The pilot record | T-0046 Move ui-conversation chat/tool-node-reader.ts into contract/ so skeleton/ApprovalPanel and DetailsPanel stop importing the chat domain \| Client Department Coordinator \| 10 of 10 passed \| approve, no tool calls \| 69c4426de \| 230,820 \| 5 min 51 s | 3.37 | heading |
| 137 | The pilot record | T-0013 Remove the RetryInternals test hook from the llm-retry apply() signature \| Llm Retry Steward \| 8 of 8 passed \| approve, no tool calls \| cbb4a77fd \| 284,616 \| 6 min 51 s | 3.37 | heading |
| 138 | The pilot record | T-0047 Stop ui-input-trigger's controller.ts and slots.ts importing../core/ directly (verify-client-domain-graph) \| Client Department Coordinator \| 10 of 10 passed \| approve, no tool calls \| 7dfd29fc1 \| 1,107,111 \| 14 min 22 s | 3.37 | heading |
| 139 | The pilot record | T-0018 Pin that a fork child's seed is a one-time snapshot of the parent \| Subagent Fork In Process Steward \| 8 of 8 passed \| approve, no tool calls \| 923f2fd31 \| 347,161 \| 4 min 18 s | 3.37 | heading |
| 140 | The pilot record | T-0032 Point the web GUI e2e-lane note at the bundles the web scaffold boots today \| Testing Note Curator \| 11 of 11 passed \| approve, no tool calls \| a95830f6f \| 188,254 \| 8 min 48 s | 3.37 | heading |
| 141 | The pilot record | T-0033 Bring the shared-base-overlays note's Decision up to the bundle layout that superseded it \| Simplification Note Curator \| 12 of 12 passed \| approve, no tool calls \| 7a0dccd45 \| 302,514 \| 7 min 5 s | 3.37 | heading |
| 142 | The pilot record | T-0048 Mount a bench git-boundary plugin that sets GIT_CEILING_DIRECTORIES to the Proving Ground runs root \| Fixture Dataset Curator \| 10 of 10 passed \| approve, no tool calls \| 1e174819f \| 645,570 \| 10 min 51 s | 3.37 | heading |
| 143 | The pilot record | T-0034 List the four shipped client packages the client/ group README omits \| Client Department Coordinator \| 11 of 11 passed \| approve, no tool calls \| 995cfbff8 \| 231,853 \| 9 min 40 s | 3.37 | heading |
| 144 | The pilot record | T-0035 State in vendor/README.md that vendored versions follow the release sequence, not upstream \| Vendoring Policy Standard Author \| 11 of 11 passed \| approve, no tool calls \| 4b18f20fb \| 183,816 \| 14 min 26 s | 3.37 | heading |
| 145 | The pilot record | T-0038 Remove duplicated JSDoc opener above JobRegistry.onJobsChanged \| Jobs Department Coordinator \| 8 of 8 passed \| approve, no tool calls \| 1d5ba4b9a \| 210,393 \| 13 min 58 s | 3.37 | heading |
| 146 | The pilot record | T-0039 Fix ralph system-prompt guidance text to match README's quoted text \| Workflow Department Coordinator \| 9 of 9 passed \| approve, no tool calls \| 95ecc9b78 \| 101,454 \| 9 min 15 s | 3.37 | heading |
| 147 | The pilot record | T-0049 Deny the harness checkout in the Proving Ground bench cell's read barrier \| Fixture Dataset Curator \| 9 of 9 passed \| approve, no tool calls \| 5384a75ff \| 478,089 \| 6 min 59 s | 3.37 | heading |
| 148 | The pilot record | T-0050 Make the goal-round driver's compaction-livelock limit configurable through a plain Config \| Goal Department Coordinator \| 11 of 11 passed \| approve, no tool calls \| 13e26e3f0 \| 700,007 \| 25 min 8 s | 3.37 | heading |
| 149 | The pilot record | T-0051 Add the capacitated-routes optimization task (savings reference, controls, admission spec) under environments-optimization \| Fixture Dataset Curator \| 12 of 12 passed \| approve, no tool calls \| 58cfed953 \| 1,209,129 \| 25 min 49 s | 3.37 | heading |
| 150 | The pilot record | T-0052 Move the runtime agents/scope.ts primitive into contract/ so contract/sessions.ts and sessions/service.ts stop importing agents/ \| Client Department Coordinator \| 11 of 11 passed \| approve, no tool calls \| 3ef1e5597 \| 166,464 \| 9 min 47 s | 3.37 | heading |
| 151 | The pilot record | T-0053 Add distinctRuns and build the shift integration's acceptance checks from it, one per distinct command \| Fixture Dataset Curator \| 12 of 12 passed \| approve, no tool calls \| a188086cc \| 434,650 \| 8 min 59 s | 3.37 | heading |
| 152 | The pilot record | T-0054 Move WorkspaceListState and WorkspaceListPhase into runtime contract/workspaces.ts \| Client Department Coordinator \| 12 of 12 passed \| approve, no tool calls \| ea23b6be3 \| 487,864 \| 5 min 43 s | 3.37 | heading |
| 153 | The pilot record | T-0055 Move ui-conversation contextOccupancy and formatTokens into contract/ so skeleton/ContextMeter stops importing chat/StatsLine \| Client Department Coordinator \| 11 of 11 passed \| approve, no tool calls \| 3d8681fed \| 208,209 \| 3 min 45 s | 3.37 | heading |
| 154 | The pilot record | T-0057 Stop a plain agent turn that has compacted five times in a row without tool or assistant progress \| Agent Loop Steward \| 11 of 11 passed \| approve, no tool calls \| 5f548b93d \| 696,662 \| 21 min 7 s | 3.37 | heading |
| 155 | The pilot record | T-0058 Add in-route 2-opt after savings to the capacitated-routes reference and re-calibrate the ratio \| Fixture Dataset Curator \| 12 of 12 passed \| approve, no tool calls \| a3d6159fe \| 741,177 \| 27 min 1 s | 3.37 | heading |
| 156 | The pilot record | Exact commit. | 3.38 | heading |
| 157 | The pilot record | No Branch CI run tested 1d6a5d343 or cfe0a75f7 on its own. | 3.38 | heading |
| 158 | The pilot record | Verdict. | 3.38 | heading |
| 159 | The pilot record | Run 36469749793 on 52c56001d, the first run containing them that passed or failed (a run a later push cancelled reached no verdict): ✕ failed. | 3.38 | heading |
| 160 | The pilot record | Containing run. | 3.38 | heading |
| 161 | The pilot record | Run 36469749793 on 52c56001d, the push that carried them, started 28 Sep 2026, 19:05 UTC: ✕ failed. | 3.38 | heading |
| 162 | The pilot record | ✓ · coverage · passed | 3.38 | heading |
| 163 | The pilot record | ✕ · snapshots and artifacts · failed | 3.38 | heading |
| 164 | The pilot record | test:snapshot · already failing before the shift | 3.38 | heading |
| 165 | The pilot record | web browser snapshot · already failing before the shift | 3.38 | heading |
| 166 | The pilot record | ✕ · static · failed | 3.38 | heading |
| 167 | The pilot record | translation pairing · introduced by this push | 3.38 | heading |
| 168 | The pilot record | The introduced failure came from the first shipped ticket: its department edited a documentation pair without re-recording the pair’s consistency record. | 3.39 | paragraph |
| 169 | The pilot record | The engine now runs that check before a change can be approved. | 3.39 | sentence |
| 170 | The pilot record | Exact commit. | 3.40 | heading |
| 171 | The pilot record | No Branch CI run tested cba8e4682 on its own. | 3.40 | heading |
| 172 | The pilot record | Verdict. | 3.40 | heading |
| 173 | The pilot record | Run 36532805308 on dae1babd0, the first run containing them that passed or failed (a run a later push cancelled reached no verdict): ✕ failed. | 3.40 | heading |
| 174 | The pilot record | Containing run. | 3.40 | heading |
| 175 | The pilot record | Run 36532784608 on 7bd419444, the push that carried them, started 29 Sep 2026, 06:45 UTC: • cancelled before a verdict. | 3.40 | heading |
| 176 | The pilot record | Exact commit. | 3.41 | heading |
| 177 | The pilot record | No Branch CI run tested b157e0908 or a54154ce7 on its own. | 3.41 | heading |
| 178 | The pilot record | Verdict. | 3.41 | heading |
| 179 | The pilot record | Run 36562124879 on d3381c552, the first run containing them that passed or failed (a run a later push cancelled reached no verdict): ✓ passed. | 3.41 | heading |
| 180 | The pilot record | Containing run. | 3.41 | heading |
| 181 | The pilot record | Run 36561294088 on d7a854b94, the push that carried them, started 29 Sep 2026, 11:22 UTC: • cancelled before a verdict. | 3.41 | heading |
| 182 | The pilot record | Exact commit. | 3.42 | heading |
| 183 | The pilot record | No Branch CI run tested e086cb101 or ba3973e84 on its own. | 3.42 | heading |
| 184 | The pilot record | Verdict. | 3.42 | heading |
| 185 | The pilot record | Run 36576432474 on 74a8101c1, the first run containing them that passed or failed (a run a later push cancelled reached no verdict): ✕ failed. | 3.42 | heading |
| 186 | The pilot record | Containing run. | 3.42 | heading |
| 187 | The pilot record | Run 36576432474 on 74a8101c1, the push that carried them, started 29 Sep 2026, 13:37 UTC: ✕ failed. | 3.42 | heading |
| 188 | The pilot record | ✕ · coverage · failed | 3.42 | heading |
| 189 | The pilot record | test:coverage · introduced by this push | 3.42 | heading |
| 190 | The pilot record | ✓ · snapshots and artifacts · passed | 3.42 | heading |
| 191 | The pilot record | ✓ · static · passed | 3.42 | heading |
| 192 | The pilot record | Exact commit. | 3.43 | heading |
| 193 | The pilot record | No Branch CI run tested 816997324 or b26f4b959 on its own. | 3.43 | heading |
| 194 | The pilot record | Verdict. | 3.43 | heading |
| 195 | The pilot record | Run 36598884416 on ea5564148, the first run containing them that passed or failed (a run a later push cancelled reached no verdict): ✓ passed. | 3.43 | heading |
| 196 | The pilot record | Containing run. | 3.43 | heading |
| 197 | The pilot record | Run 36598394797 on 190c94d28, the push that carried them, started 29 Sep 2026, 16:31 UTC: • cancelled before a verdict. | 3.43 | heading |
| 198 | The pilot record | Exact commit. | 3.44 | heading |
| 199 | The pilot record | No Branch CI run tested 84651be1b or 46d9a5746 on its own. | 3.44 | heading |
| 200 | The pilot record | Verdict. | 3.44 | heading |
| 201 | The pilot record | Run 36643449042 on 942a38313, the first run containing them that passed or failed (a run a later push cancelled reached no verdict): ✕ failed. | 3.44 | heading |
| 202 | The pilot record | Containing run. | 3.44 | heading |
| 203 | The pilot record | Run 36643449042 on 942a38313, the push that carried them, started 29 Sep 2026, 23:07 UTC: ✕ failed. | 3.44 | heading |
| 204 | The pilot record | ✕ · coverage · failed | 3.44 | heading |
| 205 | The pilot record | test:coverage · introduced by this push | 3.44 | heading |
| 206 | The pilot record | ✓ · snapshots and artifacts · passed | 3.44 | heading |
| 207 | The pilot record | ✓ · static · passed | 3.44 | heading |
| 208 | The pilot record | Exact commit. | 3.45 | heading |
| 209 | The pilot record | No Branch CI run tested c7c51334d on its own. | 3.45 | heading |
| 210 | The pilot record | Verdict. | 3.45 | heading |
| 211 | The pilot record | No run containing these commits has reached a verdict yet. | 3.45 | heading |
| 212 | The pilot record | Containing run. | 3.45 | heading |
| 213 | The pilot record | No Branch CI run contains these commits yet. | 3.45 | heading |
| 214 | The pilot record | Exact commit. | 3.46 | heading |
| 215 | The pilot record | No Branch CI run tested 35b39deec on its own. | 3.46 | heading |
| 216 | The pilot record | Verdict. | 3.46 | heading |
| 217 | The pilot record | No run containing these commits has reached a verdict yet. | 3.46 | heading |
| 218 | The pilot record | Containing run. | 3.46 | heading |
| 219 | The pilot record | No Branch CI run contains these commits yet. | 3.46 | heading |
| 220 | The pilot record | Exact commit. | 3.47 | heading |
| 221 | The pilot record | No Branch CI run tested ec3b46541 on its own. | 3.47 | heading |
| 222 | The pilot record | Verdict. | 3.47 | heading |
| 223 | The pilot record | No run containing these commits has reached a verdict yet. | 3.47 | heading |
| 224 | The pilot record | Containing run. | 3.47 | heading |
| 225 | The pilot record | No Branch CI run contains these commits yet. | 3.47 | heading |
| 226 | The pilot record | Exact commit. | 3.48 | heading |
| 227 | The pilot record | No Branch CI run tested 8a15f0aaa on its own. | 3.48 | heading |
| 228 | The pilot record | Verdict. | 3.48 | heading |
| 229 | The pilot record | No run containing these commits has reached a verdict yet. | 3.48 | heading |
| 230 | The pilot record | Containing run. | 3.48 | heading |
| 231 | The pilot record | No Branch CI run contains these commits yet. | 3.48 | heading |
| 232 | The pilot record | Exact commit. | 3.49 | heading |
| 233 | The pilot record | No Branch CI run tested 8c13c85b1 on its own. | 3.49 | heading |
| 234 | The pilot record | Verdict. | 3.49 | heading |
| 235 | The pilot record | No run containing these commits has reached a verdict yet. | 3.49 | heading |
| 236 | The pilot record | Containing run. | 3.49 | heading |
| 237 | The pilot record | No Branch CI run contains these commits yet. | 3.49 | heading |
| 238 | The pilot record | Exact commit. | 3.50 | heading |
| 239 | The pilot record | No Branch CI run tested 315249a01 on its own. | 3.50 | heading |
| 240 | The pilot record | Verdict. | 3.50 | heading |
| 241 | The pilot record | No run containing these commits has reached a verdict yet. | 3.50 | heading |
| 242 | The pilot record | Containing run. | 3.50 | heading |
| 243 | The pilot record | No Branch CI run contains these commits yet. | 3.50 | heading |
| 244 | The pilot record | Exact commit. | 3.51 | heading |
| 245 | The pilot record | No Branch CI run tested ed0ad65af on its own. | 3.51 | heading |
| 246 | The pilot record | Verdict. | 3.51 | heading |
| 247 | The pilot record | No run containing these commits has reached a verdict yet. | 3.51 | heading |
| 248 | The pilot record | Containing run. | 3.51 | heading |
| 249 | The pilot record | No Branch CI run contains these commits yet. | 3.51 | heading |
| 250 | The pilot record | Exact commit. | 3.52 | heading |
| 251 | The pilot record | No Branch CI run tested bd93bfbeb on its own. | 3.52 | heading |
| 252 | The pilot record | Verdict. | 3.52 | heading |
| 253 | The pilot record | No run containing these commits has reached a verdict yet. | 3.52 | heading |
| 254 | The pilot record | Containing run. | 3.52 | heading |
| 255 | The pilot record | No Branch CI run contains these commits yet. | 3.52 | heading |
| 256 | The pilot record | Exact commit. | 3.53 | heading |
| 257 | The pilot record | No Branch CI run tested 69c4426de on its own. | 3.53 | heading |
| 258 | The pilot record | Verdict. | 3.53 | heading |
| 259 | The pilot record | No run containing these commits has reached a verdict yet. | 3.53 | heading |
| 260 | The pilot record | Containing run. | 3.53 | heading |
| 261 | The pilot record | No Branch CI run contains these commits yet. | 3.53 | heading |
| 262 | The pilot record | Exact commit. | 3.54 | heading |
| 263 | The pilot record | No Branch CI run tested cbb4a77fd on its own. | 3.54 | heading |
| 264 | The pilot record | Verdict. | 3.54 | heading |
| 265 | The pilot record | No run containing these commits has reached a verdict yet. | 3.54 | heading |
| 266 | The pilot record | Containing run. | 3.54 | heading |
| 267 | The pilot record | No Branch CI run contains these commits yet. | 3.54 | heading |
| 268 | The pilot record | Exact commit. | 3.55 | heading |
| 269 | The pilot record | No Branch CI run tested 7dfd29fc1 on its own. | 3.55 | heading |
| 270 | The pilot record | Verdict. | 3.55 | heading |
| 271 | The pilot record | No run containing these commits has reached a verdict yet. | 3.55 | heading |
| 272 | The pilot record | Containing run. | 3.55 | heading |
| 273 | The pilot record | No Branch CI run contains these commits yet. | 3.55 | heading |
| 274 | The pilot record | Exact commit. | 3.56 | heading |
| 275 | The pilot record | No Branch CI run tested 923f2fd31 on its own. | 3.56 | heading |
| 276 | The pilot record | Verdict. | 3.56 | heading |
| 277 | The pilot record | No run containing these commits has reached a verdict yet. | 3.56 | heading |
| 278 | The pilot record | Containing run. | 3.56 | heading |
| 279 | The pilot record | No Branch CI run contains these commits yet. | 3.56 | heading |
| 280 | The pilot record | Exact commit. | 3.57 | heading |
| 281 | The pilot record | No Branch CI run tested a95830f6f on its own. | 3.57 | heading |
| 282 | The pilot record | Verdict. | 3.57 | heading |
| 283 | The pilot record | No run containing these commits has reached a verdict yet. | 3.57 | heading |
| 284 | The pilot record | Containing run. | 3.57 | heading |
| 285 | The pilot record | No Branch CI run contains these commits yet. | 3.57 | heading |
| 286 | The pilot record | Exact commit. | 3.58 | heading |
| 287 | The pilot record | No Branch CI run tested 7a0dccd45 on its own. | 3.58 | heading |
| 288 | The pilot record | Verdict. | 3.58 | heading |
| 289 | The pilot record | No run containing these commits has reached a verdict yet. | 3.58 | heading |
| 290 | The pilot record | Containing run. | 3.58 | heading |
| 291 | The pilot record | No Branch CI run contains these commits yet. | 3.58 | heading |
| 292 | The pilot record | Exact commit. | 3.59 | heading |
| 293 | The pilot record | No Branch CI run tested 1e174819f on its own. | 3.59 | heading |
| 294 | The pilot record | Verdict. | 3.59 | heading |
| 295 | The pilot record | No run containing these commits has reached a verdict yet. | 3.59 | heading |
| 296 | The pilot record | Containing run. | 3.59 | heading |
| 297 | The pilot record | No Branch CI run contains these commits yet. | 3.59 | heading |
| 298 | The pilot record | Exact commit. | 3.60 | heading |
| 299 | The pilot record | No Branch CI run tested 995cfbff8 on its own. | 3.60 | heading |
| 300 | The pilot record | Verdict. | 3.60 | heading |
| 301 | The pilot record | No run containing these commits has reached a verdict yet. | 3.60 | heading |
| 302 | The pilot record | Containing run. | 3.60 | heading |
| 303 | The pilot record | No Branch CI run contains these commits yet. | 3.60 | heading |
| 304 | The pilot record | Exact commit. | 3.61 | heading |
| 305 | The pilot record | No Branch CI run tested 4b18f20fb on its own. | 3.61 | heading |
| 306 | The pilot record | Verdict. | 3.61 | heading |
| 307 | The pilot record | No run containing these commits has reached a verdict yet. | 3.61 | heading |
| 308 | The pilot record | Containing run. | 3.61 | heading |
| 309 | The pilot record | No Branch CI run contains these commits yet. | 3.61 | heading |
| 310 | The pilot record | Exact commit. | 3.62 | heading |
| 311 | The pilot record | No Branch CI run tested 1d5ba4b9a on its own. | 3.62 | heading |
| 312 | The pilot record | Verdict. | 3.62 | heading |
| 313 | The pilot record | No run containing these commits has reached a verdict yet. | 3.62 | heading |
| 314 | The pilot record | Containing run. | 3.62 | heading |
| 315 | The pilot record | No Branch CI run contains these commits yet. | 3.62 | heading |
| 316 | The pilot record | Exact commit. | 3.63 | heading |
| 317 | The pilot record | No Branch CI run tested 95ecc9b78 on its own. | 3.63 | heading |
| 318 | The pilot record | Verdict. | 3.63 | heading |
| 319 | The pilot record | No run containing these commits has reached a verdict yet. | 3.63 | heading |
| 320 | The pilot record | Containing run. | 3.63 | heading |
| 321 | The pilot record | No Branch CI run contains these commits yet. | 3.63 | heading |
| 322 | The pilot record | Exact commit. | 3.64 | heading |
| 323 | The pilot record | No Branch CI run tested 5384a75ff on its own. | 3.64 | heading |
| 324 | The pilot record | Verdict. | 3.64 | heading |
| 325 | The pilot record | No run containing these commits has reached a verdict yet. | 3.64 | heading |
| 326 | The pilot record | Containing run. | 3.64 | heading |
| 327 | The pilot record | No Branch CI run contains these commits yet. | 3.64 | heading |
| 328 | The pilot record | Exact commit. | 3.65 | heading |
| 329 | The pilot record | No Branch CI run tested 13e26e3f0 on its own. | 3.65 | heading |
| 330 | The pilot record | Verdict. | 3.65 | heading |
| 331 | The pilot record | No run containing these commits has reached a verdict yet. | 3.65 | heading |
| 332 | The pilot record | Containing run. | 3.65 | heading |
| 333 | The pilot record | No Branch CI run contains these commits yet. | 3.65 | heading |
| 334 | The pilot record | Exact commit. | 3.66 | heading |
| 335 | The pilot record | No Branch CI run tested 58cfed953 on its own. | 3.66 | heading |
| 336 | The pilot record | Verdict. | 3.66 | heading |
| 337 | The pilot record | No run containing these commits has reached a verdict yet. | 3.66 | heading |
| 338 | The pilot record | Containing run. | 3.66 | heading |
| 339 | The pilot record | No Branch CI run contains these commits yet. | 3.66 | heading |
| 340 | The pilot record | Exact commit. | 3.67 | heading |
| 341 | The pilot record | No Branch CI run tested 3ef1e5597 on its own. | 3.67 | heading |
| 342 | The pilot record | Verdict. | 3.67 | heading |
| 343 | The pilot record | No run containing these commits has reached a verdict yet. | 3.67 | heading |
| 344 | The pilot record | Containing run. | 3.67 | heading |
| 345 | The pilot record | No Branch CI run contains these commits yet. | 3.67 | heading |
| 346 | The pilot record | Exact commit. | 3.68 | heading |
| 347 | The pilot record | No Branch CI run tested a188086cc on its own. | 3.68 | heading |
| 348 | The pilot record | Verdict. | 3.68 | heading |
| 349 | The pilot record | No run containing these commits has reached a verdict yet. | 3.68 | heading |
| 350 | The pilot record | Containing run. | 3.68 | heading |
| 351 | The pilot record | No Branch CI run contains these commits yet. | 3.68 | heading |
| 352 | The pilot record | Exact commit. | 3.69 | heading |
| 353 | The pilot record | No Branch CI run tested ea23b6be3 on its own. | 3.69 | heading |
| 354 | The pilot record | Verdict. | 3.69 | heading |
| 355 | The pilot record | No run containing these commits has reached a verdict yet. | 3.69 | heading |
| 356 | The pilot record | Containing run. | 3.69 | heading |
| 357 | The pilot record | No Branch CI run contains these commits yet. | 3.69 | heading |
| 358 | The pilot record | Exact commit. | 3.70 | heading |
| 359 | The pilot record | No Branch CI run tested 3d8681fed on its own. | 3.70 | heading |
| 360 | The pilot record | Verdict. | 3.70 | heading |
| 361 | The pilot record | No run containing these commits has reached a verdict yet. | 3.70 | heading |
| 362 | The pilot record | Containing run. | 3.70 | heading |
| 363 | The pilot record | No Branch CI run contains these commits yet. | 3.70 | heading |
| 364 | The pilot record | Exact commit. | 3.71 | heading |
| 365 | The pilot record | No Branch CI run tested 5f548b93d on its own. | 3.71 | heading |
| 366 | The pilot record | Verdict. | 3.71 | heading |
| 367 | The pilot record | No run containing these commits has reached a verdict yet. | 3.71 | heading |
| 368 | The pilot record | Containing run. | 3.71 | heading |
| 369 | The pilot record | No Branch CI run contains these commits yet. | 3.71 | heading |
| 370 | The pilot record | Exact commit. | 3.72 | heading |
| 371 | The pilot record | No Branch CI run tested a3d6159fe on its own. | 3.72 | heading |
| 372 | The pilot record | Verdict. | 3.72 | heading |
| 373 | The pilot record | No run containing these commits has reached a verdict yet. | 3.72 | heading |
| 374 | The pilot record | Containing run. | 3.72 | heading |
| 375 | The pilot record | No Branch CI run contains these commits yet. | 3.72 | heading |
| 376 | The pilot record | Branch CI runs the static, coverage and snapshot lanes on every push to the development branch. | 3.74 | paragraph |
| 377 | The pilot record | Of 173 completed runs since 27 Sep 2026, 15:36 UTC, 44 passed, 55 failed and 74 were cancelled by a later push before a verdict. | 3.74 | sentence |
| 378 | The pilot record | The newest run with a verdict finished at 7 Oct 2026, 23:18 UTC and passed. | 3.74 | paragraph |
| 379 | The pilot record | 79 of 147 seats are occupied by a recorded deliverable, and 39 delivered in the 24 hours to 21 Dec 2026, 21:31 UTC. | 3.76 | paragraph |
| 380 | The pilot record | Ten seats are vacant by construction: five CI judges whose lanes this fork does not run and five observers whose backends nothing here composes. | 3.76 | sentence |
| 381 | Measured quality | How well the harness and the code-safety program perform, measured against tasks and targets whose answers are known. | none | none |
| 382 | Measured quality | The harness is measured on 44 task environments across 6 domains; the two hardest tiers are judged on hidden cases the implementer never sees. | 4.1, 4.2 | sentence |
| 383 | Measured quality | A frozen paired experiment runs the same cells under two arms that differ in one field and reads the difference with a bootstrap interval; its verdict is promote or reject only when the interval clears the plan’s thresholds. | 4.1, 4.2, 4.3, 4.4 | paragraph |
| 384 | Measured quality | 22 frozen pairs are on record, and 3 reached a decisive verdict. | 4.3, 4.4 | sentence |
| 385 | Measured quality | The model matters most. | 4.5 | heading |
| 386 | Measured quality | On tier 5 a larger model certified 16 of 16 cells against 13 for the middle model (+0.19, interval [0.13, 0.25], promote); a smaller one certified 1 against 14 (−0.81, interval [−0.88, −0.75], reject). | 4.5 | heading |
| 387 | Measured quality | The harness loop and the product’s own loop are level on results. | 4.5 | heading |
| 388 | Measured quality | 15 against 14 of 16 sealed tier-5 cells (−0.06, interval [−0.13, 0.00], inconclusive); 40 against 40 of 40 on the public polyglot suite. | 4.5 | heading |
| 389 | Measured quality | Retrying helps, by less than the first reading. | 4.5 | heading |
| 390 | Measured quality | Three attempts against one read −0.38, interval [−0.56, −0.19], reject in the first pair; the 2 replications read −0.06, interval [−0.13, 0.00], inconclusive and −0.06, interval [−0.19, 0.06], inconclusive. | 4.5 | heading |
| 391 | Measured quality | No harness mechanism has been promoted. | 4.5 | heading |
| 392 | Measured quality | The largest mechanism reading, a self-review turn before validation, is +0.17, interval [−0.04, 0.38], inconclusive. | 4.5 | heading |
| 393 | Measured quality | The instrument’s resolution. | 4.6 | paragraph |
| 394 | Measured quality | A repeat of the same 16 cells differs by about one cell, so one pair of 16 cannot resolve an effect smaller than about 0.19. | 4.6 | sentence |
| 395 | Measured quality | The code-safety program reviews a codebase in six departments — secrets, injection, access, data, dependencies and platform — and a committed examiner rejects any finding whose cited line does not hold; a finding it passes is line-verified: the quoted text is at the cited line of the cited file, which does not show that the finding is a real defect. | 4.13, 4.7 | paragraph |
| 396 | Measured quality | Every review sends the code it reads to the model API and commits records that quote it. | 4.13 | sentence |
| 397 | Measured quality | Recall is read against targets whose defects are documented: OWASP NodeGoat, with 18 issues, and Damn Vulnerable Java Application (dvja), with 14. | 4.13, 4.7 | paragraph |
| 398 | Measured quality | A documented issue counts as found when a finding cites its file within three lines of the issue’s lines. | 4.7 | sentence |
| 399 | Measured quality | Each tier ran once. | 4.9 | paragraph |
| 400 | Measured quality | On this small application one model in one pass found 15 of 18 documented issues, more than the enterprise’s 13; the scanner found 4. | 4.9 | paragraph |
| 401 | Measured quality | The single pass released 23 findings, unverified: nothing checked them against the code. | 4.9 | paragraph |
| 402 | Measured quality | The enterprise released 47, each line-verified, with a record of how every finding was reached; 15 of them land on no documented issue and are untriaged candidates, not established defects. | 4.9 | sentence |
| 403 | Measured quality | The 10 reviews of the same revision without the diagnosed checklists found between 13 and 15 of 18 documented issues, each within three lines. | 4.10 | heading |
| 404 | Measured quality | A generalist department added nothing. | 4.10 | heading |
| 405 | Measured quality | Checklists written from a diagnosis of the enterprise’s misses on this application found 18 and 18 in their two runs against 14 and 15 without them, an in-sample reading, because the checklists were written from the application they were scored on; whether they transfer to another codebase is untested. | 4.10 | heading |
| 406 | Measured quality | On Damn Vulnerable Java Application (dvja) the review found 13 of 14. | 4.10 | heading |
| 407 | Measured quality | With no ground truth for a client’s code, recall is read by planting defects in a copy without telling the review. | 4.12 | paragraph |
| 408 | Measured quality | On this repository’s own packages the review caught 6 of 8 planted defects within three lines, 95% interval 0.41 to 0.93. | 4.12 | paragraph |
| 409 | Measured quality | Three of the planted sites carried no reachable defect; on the five that did, it caught five. | 4.12 | sentence |
| 410 | Data handling, governance and audit | Where a client’s code and the records of the work go, the controls on what an agent can read, run and ship, and the record that makes each action attributable. | none | none |
| 411 | Data handling, governance and audit | A shift runs on one review machine. | 5.1 | sentence |
| 412 | Data handling, governance and audit | Four movements of data cross its edge; the arrows point the way the data moves. | 5.1 | paragraph |
| 413 | Data handling, governance and audit | A scratch clone of the branch, one worktree per department · cloned at the start of each shift · GitHub: the development branch | 5.1 | sentence |
| 414 | Data handling, governance and audit | Department, reviewer and intake sessions · every model request: the conversation, with the contents of each file a department reads · Anthropic’s model API, under the operator’s Claude Code login | 5.2 | sentence |
| 415 | Data handling, governance and audit | Shift records: every session log · committed and pushed at the end of each shift · GitHub: this repository, public | 5.3 | sentence |
| 416 | Data handling, governance and audit | Claude Code transcripts of the operator and of every department · pushed every 5 minutes; credential-shaped strings masked, the rest as written · GitHub: this repository, public | 5.4 | sentence |
| 417 | Data handling, governance and audit | The repository’s visibility on GitHub is public. | 5.5 | sentence |
| 418 | Data handling, governance and audit | A client’s code read by a department therefore reaches Anthropic’s model API under the operator’s Claude Code login, and the session logs and transcripts that hold it are published with the repository. | 5.5, 5.31 | paragraph |
| 419 | Data handling, governance and audit | Every movement of the data, the terms of each destination and what the repository does not record about them are on the data-handling page. | 5.31 | sentence |
| 420 | Data handling, governance and audit | An Anthropic API organisation for the engagement, under a data processing agreement with zero data retention, in place of the operator’s login. | none | none |
| 421 | Data handling, governance and audit | The records, session logs and transcripts of the engagement kept in a private repository, and the live capture pointed at it. | none | none |
| 422 | Data handling, governance and audit | Data-use terms naming the client, the agreement, the purposes, the residency and the retention pinned on every session. | 5.6 | sentence |
| 423 | Data handling, governance and audit | Execution isolation \| Shift departments, reviewers, intake and code-safety reviews run unconfined, as the host user: each department works in its own worktree of a scratch clone whose push address is unreachable, which contains a mistaken push but is not a sandbox, and nothing yet limits their network or the host files and credentials they can read. | 5.9 | sentence |
| 424 | Data handling, governance and audit | The harness’s operating-system sandbox (bubblewrap, then Landlock on Linux; Seatbelt on macOS; a restricted token on Windows) confines the Proving Ground bench only. \| Every bench cell has run sealed since 8 Sep 2026, 09:25 UTC: only the cell’s workspace is visible to it. | 5.7, 5.8 | sentence |
| 425 | Data handling, governance and audit | Running departments under that sandbox, without the host’s credentials in their environment, is work to finish before any client engagement. | 5.9, 5.7, 5.8 | paragraph |
| 426 | Data handling, governance and audit | Least privilege on reads \| The read barrier denies implementing and judging sessions the directories the validator owns, enforced where the filesystem capability opens a path. \| Reads refused on the code-safety records: 0. | 5.10, 5.11 | sentence |
| 427 | Data handling, governance and audit | Separation of duties \| The reviewer of a change is a separate session with no parent and an empty directory, and has had no tools since the second shift; it sees the diff, the commit messages and the check output, not the implementer’s work. | 5.12, 5.13 | paragraph |
| 428 | Data handling, governance and audit | Its route and model are configured apart from the departments’, but every review so far ran the same model through the same Claude Code login as the departments. | 5.12, 5.13 | paragraph |
| 429 | Data handling, governance and audit | Since 29 Sep, 10:15 UTC (commit 3291b6402) a ticket it rejects is held for a person and not reviewed again; before that rule, T-0019 was rejected on 28 Sep at 18:19 UTC, reviewed again and shipped. \| Shift 171951-516d: 2 reviews, 6 tool calls; Shift 182951-78a6: 2 reviews, 0 tool calls; Shift 001527-881f: 1 reviews, 0 tool calls; Shift 081308-24b5: 1 reviews, 0 tool calls; Shift 101309-c95c: 2 reviews, 0 tool calls; Shift 121310-3eae: 2 reviews, 0 tool calls; Shift 161311-58c9: 2 reviews, 0 tool calls; Shift 201313-0965: 2 reviews, 0 tool calls; Shift 221307-dd9a: 2 reviews, 0 tool calls; Shift 011509-d34d: 2 reviews, 0 tool calls; Shift 021507-2d1a: 2 reviews, 0 tool calls; Shift 031306-58c3: 2 reviews, 0 tool calls; Shift 051414-2edc: 2 reviews, 0 tool calls; Shift 061518-112f: 2 reviews, 0 tool calls; Shift 071434-4a05: 2 reviews, 0 tool calls; Shift 081305-4d92: 2 reviews, 0 tool calls; Shift 091531-5a88: 2 reviews, 0 tool calls; Shift 101307-4c6b: 2 reviews, 0 tool calls; Shift 131308-4749: 2 reviews, 0 tool calls; Shift 141628-08ae: 2 reviews, 0 tool calls; Shift 161755-225a: 2 reviews, 0 tool calls; Shift 181518-9843: 2 reviews, 0 tool calls; Shift 191517-1764: 1 reviews, 0 tool calls; Shift 201558-cdf6: 2 reviews, 0 tool calls. | 5.12, 5.13 | sentence |
| 430 | Data handling, governance and audit | Independent verification \| A committed examiner re-reads every code-safety finding at the line it cites and fails the release if the text is not there. \| Records whose examiner passed: 14 of 14. | 5.20, 5.21 | sentence |
| 431 | Data handling, governance and audit | Sign-off \| A shift and an intake each record a spec freeze and a release. | 5.22, 5.23 | paragraph |
| 432 | Data handling, governance and audit | A person’s sign-off would carry the principal, the SHA-256 of what was signed and the evidence, unauthenticated; unattended runs record both as decisions of the engine, under a machine principal, and no person approves a release. \| 10 sign-off events in 5 records were written by the engine as the program opened, at most 2 ms apart, under “enterprise-operator” and “enterprise-intake-operator” with the kind “human”: machine decisions labelled as a person’s. | 5.22 | sentence |
| 433 | Data handling, governance and audit | 37 records carry the engine’s decisions, under “daliesk-enterprise-shift” and “daliesk-enterprise-intake” with the kind “machine”. | 5.22, 5.23 | paragraph |
| 434 | Data handling, governance and audit | No person signs a change before it is pushed. | 5.23 | sentence |
| 435 | Data handling, governance and audit | Data use and retention \| A session pins its terms when it is created — client, agreement, purposes, residency, retention, redaction profile — and later terms may only narrow them. | 5.6, 5.24 | paragraph |
| 436 | Data handling, governance and audit | Exports are refused without a redaction profile. \| 3,016 of 3,126 bench sessions pin terms; code-safety 0 of 114, shifts 0 of 141, intake 0 of 43. | 5.6, 5.24 | sentence |
| 437 | Data handling, governance and audit | Secrets in records \| Key material a review reads out of a target is replaced before its record is committed; shift records cut credential-shaped strings and count them, and the live capture masks them. \| Code-safety records with redactions: 14; strings cut from shift records: 285. | 5.25, 5.26, 5.27 | sentence |
| 438 | Data handling, governance and audit | Audit trail \| The ledger is append-only, enforced by a gate since commit 580d9e688 (29 Sep, 10:54 UTC). | 5.28, 5.29, 5.30 | paragraph |
| 439 | Data handling, governance and audit | Before that gate the ledger was edited: commit dae1babd0 (29 Sep, 06:45 UTC) rewrote the shipped commit on T-0007’s line in place, and commits d46e02bd9, d1aec806b, 1f669dbf9 and 8a4dd9c02 inserted lines mid-file; the gate’s commit lists them. | 5.28, 5.29, 5.30 | paragraph |
| 440 | Data handling, governance and audit | Each shift record keeps every session log with each file’s SHA-256; each commit names its shift, ticket, seat, program and sessions. | 5.28, 5.29, 5.30 | paragraph |
| 441 | Data handling, governance and audit | Anything that reached a model is reconstructable from the session logs, except the sessions the loss register (LOSSES.md) records as erased by a container reset. \| Ledger lines: 642; session logs in committed records: 3,240. | 5.28, 5.29, 5.30 | sentence |
| 442 | Data handling, governance and audit | The ledger records 43 approvals and 2 rejections by the separate reviewer session. | 5.15 | sentence |
| 443 | Data handling, governance and audit | Each review ran in a session of its own that never saw the department’s. | 5.15, 5.17 | paragraph |
| 444 | Data handling, governance and audit | 37 of the ledger’s reviews name the reviewer’s model and route; the older lines read reviewer not recorded, and the model each review’s request was sent with is read from its own session log. | 5.17 | sentence |
| 445 | Data handling, governance and audit | T-0019, shift 171951-516d: the reviewer rejected the change; a later review approved the same ticket and it shipped as cfe0a75f7, which overturned the rejection. | 5.18 | sentence |
| 446 | Data handling, governance and audit | T-0012, shift 182951-78a6: the reviewer approved the change and it shipped as 1d6a5d343; it was reworked afterwards by b7cf48055 (“fix(llm-pi-ai): re-record the README pair the first shipped ticket left unrecorded”). | 5.19 | sentence |
| 447 | Data handling, governance and audit | T-0012 · review-t-0012-79328c42 \| 171951-516d, 28 Sep 2026, 18:19 UTC \| approved \| reviewer not recorded \| sonnet on claude-code \| 6 \| not shipped | 5.14 | sentence |
| 448 | Data handling, governance and audit | T-0019 · review-t-0019-e3dd7355 \| 171951-516d, 28 Sep 2026, 18:19 UTC \| rejected \| reviewer not recorded \| sonnet on claude-code \| 0 \| overturned: shipped later as cfe0a75f7 | 5.14 | sentence |
| 449 | Data handling, governance and audit | T-0012 · review-t-0012-fb58af6f \| 182951-78a6, 28 Sep 2026, 19:04 UTC \| approved \| reviewer not recorded \| sonnet on claude-code \| 0 \| shipped as 1d6a5d343, reworked by b7cf48055 | 5.14 | sentence |
| 450 | Data handling, governance and audit | T-0019 · review-t-0019-da50c0af \| 182951-78a6, 28 Sep 2026, 19:04 UTC \| approved \| reviewer not recorded \| sonnet on claude-code \| 0 \| shipped as cfe0a75f7 | 5.14 | sentence |
| 451 | Data handling, governance and audit | T-0007 · review-t-0007-51a05d12 \| 001527-881f, 29 Sep 2026, 02:04 UTC \| approved \| reviewer not recorded \| sonnet on claude-code \| 0 \| shipped as cba8e4682 | 5.14 | sentence |
| 452 | Data handling, governance and audit | T-0016 · review-t-0016-f22a14a7 \| 081308-24b5, 29 Sep 2026, 09:37 UTC \| approved \| reviewer not recorded \| sonnet on claude-code \| 0 \| not shipped | 5.14 | sentence |
| 453 | Data handling, governance and audit | T-0020 · review-t-0020-c3b2dc5a \| 101309-c95c, 29 Sep 2026, 11:06 UTC \| approved \| reviewer not recorded \| sonnet on claude-code \| 0 \| shipped as b157e0908 | 5.14 | sentence |
| 454 | Data handling, governance and audit | T-0021 · review-t-0021-f02dd27f \| 101309-c95c, 29 Sep 2026, 11:06 UTC \| approved \| reviewer not recorded \| sonnet on claude-code \| 0 \| shipped as a54154ce7 | 5.14 | sentence |
| 455 | Data handling, governance and audit | T-0003 · review-t-0003-9462100b \| 121310-3eae, 29 Sep 2026, 13:37 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as e086cb101 | 5.14 | sentence |
| 456 | Data handling, governance and audit | T-0040 · review-t-0040-89ca51a7 \| 121310-3eae, 29 Sep 2026, 13:37 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as ba3973e84 | 5.14 | sentence |
| 457 | Data handling, governance and audit | T-0011 · review-t-0011-46d9ba45 \| 161311-58c9, 29 Sep 2026, 16:31 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 816997324 | 5.14 | sentence |
| 458 | Data handling, governance and audit | T-0027 · review-t-0027-edabf50d \| 161311-58c9, 29 Sep 2026, 16:31 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as b26f4b959 | 5.14 | sentence |
| 459 | Data handling, governance and audit | T-0015 · review-t-0015-70c0432b \| 201313-0965, 29 Sep 2026, 20:46 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| not shipped | 5.14 | sentence |
| 460 | Data handling, governance and audit | T-0028 · review-t-0028-a50f9c0d \| 201313-0965, 29 Sep 2026, 20:46 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| not shipped | 5.14 | sentence |
| 461 | Data handling, governance and audit | T-0017 · review-t-0017-dfbe8005 \| 221307-dd9a, 29 Sep 2026, 23:07 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 84651be1b | 5.14 | sentence |
| 462 | Data handling, governance and audit | T-0029 · review-t-0029-3e7cbf28 \| 221307-dd9a, 29 Sep 2026, 23:07 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 46d9a5746 | 5.14 | sentence |
| 463 | Data handling, governance and audit | T-0041 · review-t-0041-b15d5f36 \| 011509-d34d, 21 Dec 2026, 01:42 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as c7c51334d | 5.14 | sentence |
| 464 | Data handling, governance and audit | T-0042 · review-t-0042-ab9c2ea2 \| 011509-d34d, 21 Dec 2026, 01:42 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 35b39deec | 5.14 | sentence |
| 465 | Data handling, governance and audit | T-0002 · review-t-0002-b279adef \| 021507-2d1a, 21 Dec 2026, 02:46 UTC \| rejected \| sonnet on claude-code \| sonnet on claude-code \| 0 \| not shipped | 5.14 | sentence |
| 466 | Data handling, governance and audit | T-0043 · review-t-0043-0d91d2fa \| 021507-2d1a, 21 Dec 2026, 02:46 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as ec3b46541 | 5.14 | sentence |
| 467 | Data handling, governance and audit | T-0004 · review-t-0004-dfe62d0a \| 031306-58c3, 21 Dec 2026, 03:52 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 8a15f0aaa | 5.14 | sentence |
| 468 | Data handling, governance and audit | T-0030 · review-t-0030-f9f82712 \| 031306-58c3, 21 Dec 2026, 03:52 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 8c13c85b1 | 5.14 | sentence |
| 469 | Data handling, governance and audit | T-0010 · review-t-0010-1995d0f4 \| 051414-2edc, 21 Dec 2026, 05:32 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 315249a01 | 5.14 | sentence |
| 470 | Data handling, governance and audit | T-0044 · review-t-0044-e546ba4c \| 051414-2edc, 21 Dec 2026, 05:32 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as ed0ad65af | 5.14 | sentence |
| 471 | Data handling, governance and audit | T-0045 · review-t-0045-f6942fe1 \| 061518-112f, 21 Dec 2026, 06:34 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as bd93bfbeb | 5.14 | sentence |
| 472 | Data handling, governance and audit | T-0046 · review-t-0046-8ec46a12 \| 061518-112f, 21 Dec 2026, 06:34 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 69c4426de | 5.14 | sentence |
| 473 | Data handling, governance and audit | T-0013 · review-t-0013-d3a50d51 \| 071434-4a05, 21 Dec 2026, 07:44 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as cbb4a77fd | 5.14 | sentence |
| 474 | Data handling, governance and audit | T-0047 · review-t-0047-b6f4d1b6 \| 071434-4a05, 21 Dec 2026, 07:44 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 7dfd29fc1 | 5.14 | sentence |
| 475 | Data handling, governance and audit | T-0018 · review-t-0018-a2b3addc \| 081305-4d92, 21 Dec 2026, 08:45 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 923f2fd31 | 5.14 | sentence |
| 476 | Data handling, governance and audit | T-0032 · review-t-0032-1029b106 \| 081305-4d92, 21 Dec 2026, 08:45 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as a95830f6f | 5.14 | sentence |
| 477 | Data handling, governance and audit | T-0033 · review-t-0033-5c0133fb \| 091531-5a88, 21 Dec 2026, 09:52 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 7a0dccd45 | 5.14 | sentence |
| 478 | Data handling, governance and audit | T-0048 · review-t-0048-b86b12ed \| 091531-5a88, 21 Dec 2026, 09:52 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 1e174819f | 5.14 | sentence |
| 479 | Data handling, governance and audit | T-0034 · review-t-0034-1b1541e1 \| 101307-4c6b, 21 Dec 2026, 11:13 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 995cfbff8 | 5.14 | sentence |
| 480 | Data handling, governance and audit | T-0035 · review-t-0035-6a35d45c \| 101307-4c6b, 21 Dec 2026, 11:13 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 4b18f20fb | 5.14 | sentence |
| 481 | Data handling, governance and audit | T-0038 · review-t-0038-badd981e \| 131308-4749, 21 Dec 2026, 13:45 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 1d5ba4b9a | 5.14 | sentence |
| 482 | Data handling, governance and audit | T-0039 · review-t-0039-fcf21629 \| 131308-4749, 21 Dec 2026, 13:45 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 95ecc9b78 | 5.14 | sentence |
| 483 | Data handling, governance and audit | T-0049 · review-t-0049-5af337b5 \| 141628-08ae, 21 Dec 2026, 15:43 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 5384a75ff | 5.14 | sentence |
| 484 | Data handling, governance and audit | T-0050 · review-t-0050-941a9f29 \| 141628-08ae, 21 Dec 2026, 15:43 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 13e26e3f0 | 5.14 | sentence |
| 485 | Data handling, governance and audit | T-0051 · review-t-0051-5caa26dc \| 161755-225a, 21 Dec 2026, 17:20 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 58cfed953 | 5.14 | sentence |
| 486 | Data handling, governance and audit | T-0052 · review-t-0052-2cf69c39 \| 161755-225a, 21 Dec 2026, 17:20 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 3ef1e5597 | 5.14 | sentence |
| 487 | Data handling, governance and audit | T-0053 · review-t-0053-47ed212e \| 181518-9843, 21 Dec 2026, 18:38 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as a188086cc | 5.14 | sentence |
| 488 | Data handling, governance and audit | T-0054 · review-t-0054-da52d661 \| 181518-9843, 21 Dec 2026, 18:38 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as ea23b6be3 | 5.14 | sentence |
| 489 | Data handling, governance and audit | T-0055 · review-t-0055-c394497a \| 191517-1764, 21 Dec 2026, 19:31 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 3d8681fed | 5.14 | sentence |
| 490 | Data handling, governance and audit | T-0057 · review-t-0057-c40c8493 \| 201558-cdf6, 21 Dec 2026, 21:29 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as 5f548b93d | 5.14 | sentence |
| 491 | Data handling, governance and audit | T-0058 · review-t-0058-27510147 \| 201558-cdf6, 21 Dec 2026, 21:29 UTC \| approved \| sonnet on claude-code \| sonnet on claude-code \| 0 \| shipped as a3d6159fe | 5.14 | sentence |
| 492 | Economics | What a shipped change costs in model tokens and time, as the records state it. | 6.1 | paragraph |
| 493 | Economics | The records carry no currency. | 6.1 | sentence |
| 494 | Economics | Tokens per shipped ticket · 473,313 · mean of 39, department and review | 6.2 | sentence |
| 495 | Economics | Agent time per ticket · 12.5 min · mean of 39, department and review | 6.3 | sentence |
| 496 | Economics | Shift, clone to its recorded end · 45.0 min · mean of 21 shifts that shipped; a push a person completed later is not counted | 6.4 | sentence |
| 497 | Economics | Security review time · 20.4–28.8 min · per review, over 14 reviews | 6.5 | sentence |
| 498 | Economics | T-0012 \| 1,047,317 \| 9 min 7 s | 6.6 | heading |
| 499 | Economics | T-0019 \| 475,850 \| 6 min 16 s | 6.6 | heading |
| 500 | Economics | T-0007 \| 338,500 \| 51 min 15 s | 6.6 | heading |
| 501 | Economics | T-0020 \| 202,038 \| 15 min 37 s | 6.6 | heading |
| 502 | Economics | T-0021 \| 113,380 \| 16 min 24 s | 6.6 | heading |
| 503 | Economics | T-0003 \| 365,109 \| 19 min 51 s | 6.6 | heading |
| 504 | Economics | T-0040 \| 1,223,335 \| 27 min 6 s | 6.6 | heading |
| 505 | Economics | T-0011 \| 174,226 \| 4 min 30 s | 6.6 | heading |
| 506 | Economics | T-0027 \| 121,607 \| 4 min 13 s | 6.6 | heading |
| 507 | Economics | T-0017 \| 2,215,923 \| 11 min 48 s | 6.6 | heading |
| 508 | Economics | T-0029 \| 311,048 \| 17 min 14 s | 6.6 | heading |
| 509 | Economics | T-0041 \| 396,354 \| 7 min 55 s | 6.6 | heading |
| 510 | Economics | T-0042 \| 450,974 \| 5 min 14 s | 6.6 | heading |
| 511 | Economics | T-0043 \| 805,607 \| 13 min 30 s | 6.6 | heading |
| 512 | Economics | T-0004 \| 358,572 \| 11 min 32 s | 6.6 | heading |
| 513 | Economics | T-0030 \| 173,810 \| 9 min 39 s | 6.6 | heading |
| 514 | Economics | T-0010 \| 290,446 \| 7 min 2 s | 6.6 | heading |
| 515 | Economics | T-0044 \| 191,282 \| 3 min 14 s | 6.6 | heading |
| 516 | Economics | T-0045 \| 248,005 \| 5 min 31 s | 6.6 | heading |
| 517 | Economics | T-0046 \| 230,820 \| 5 min 51 s | 6.6 | heading |
| 518 | Economics | T-0013 \| 284,616 \| 6 min 51 s | 6.6 | heading |
| 519 | Economics | T-0047 \| 1,107,111 \| 14 min 22 s | 6.6 | heading |
| 520 | Economics | T-0018 \| 347,161 \| 4 min 18 s | 6.6 | heading |
| 521 | Economics | T-0032 \| 188,254 \| 8 min 48 s | 6.6 | heading |
| 522 | Economics | T-0033 \| 302,514 \| 7 min 5 s | 6.6 | heading |
| 523 | Economics | T-0048 \| 645,570 \| 10 min 51 s | 6.6 | heading |
| 524 | Economics | T-0034 \| 231,853 \| 9 min 40 s | 6.6 | heading |
| 525 | Economics | T-0035 \| 183,816 \| 14 min 26 s | 6.6 | heading |
| 526 | Economics | T-0038 \| 210,393 \| 13 min 58 s | 6.6 | heading |
| 527 | Economics | T-0039 \| 101,454 \| 9 min 15 s | 6.6 | heading |
| 528 | Economics | T-0049 \| 478,089 \| 6 min 59 s | 6.6 | heading |
| 529 | Economics | T-0050 \| 700,007 \| 25 min 8 s | 6.6 | heading |
| 530 | Economics | T-0051 \| 1,209,129 \| 25 min 49 s | 6.6 | heading |
| 531 | Economics | T-0052 \| 166,464 \| 9 min 47 s | 6.6 | heading |
| 532 | Economics | T-0053 \| 434,650 \| 8 min 59 s | 6.6 | heading |
| 533 | Economics | T-0054 \| 487,864 \| 5 min 43 s | 6.6 | heading |
| 534 | Economics | T-0055 \| 208,209 \| 3 min 45 s | 6.6 | heading |
| 535 | Economics | T-0057 \| 696,662 \| 21 min 7 s | 6.6 | heading |
| 536 | Economics | T-0058 \| 741,177 \| 27 min 1 s | 6.6 | heading |
| 537 | Economics | Price per change is not recorded. | 6.1 | paragraph |
| 538 | Economics | Unknown: every shift ran on a flat-rate subscription route, so a per-ticket price would be an estimate, and this briefing states none. | 6.1 | sentence |
| 539 | Economics | A single model pass is cheaper and faster, and unchecked. | 6.7 | paragraph |
| 540 | Economics | On the same application one pass took 113 s and cost $0.36 by its own accounting; the enterprise took 22 min 36 s on the subscription and had every finding checked at its cited line. | 6.7 | sentence |
| 541 | Economics | Scale is not yet established. | 6.6 | paragraph |
| 542 | Economics | These means rest on 39 shipped tickets; a cost model for a client queue needs a pilot measured the same way. | 6.6 | sentence |
| 543 | Limits and risks | What the evidence does not show, and the risks a client should weigh. | none | none |
| 544 | Limits and risks | A pilot. | 7.1, 7.2, 7.3 | paragraph |
| 545 | Limits and risks | 39 tickets have shipped, 2 of them from work the operator started. | 7.1 | sentence |
| 546 | Limits and risks | The cycles the scheduler started have shipped 36, and a container reset erased the session logs of the shift of cycle-20260928T201148Z before it recorded its tickets, which the supervisor wrote to the ledger as abandoned afterwards. | 7.2, 7.3 | sentence |
| 547 | Limits and risks | Shift work is not yet sandboxed. | 7.5 | paragraph |
| 548 | Limits and risks | A department runs its commands unconfined in a worktree of a scratch clone that cannot push; the sandbox and the sealed workspace are in use on the bench only. | 7.5 | sentence |
| 549 | Limits and risks | Continuous integration has only lately turned green. | 7.6, 7.7 | paragraph |
| 550 | Limits and risks | The newest Branch CI run with a verdict passed; 44 of 173 completed Branch CI runs passed. | 7.6 | sentence |
| 551 | Limits and risks | No run tested a shipped commit on its own (0 of 39). | 7.7 | sentence |
| 552 | Limits and risks | Of the 34 pushes that carried them, the containing run of 3 failed and of 3 was cancelled by a later push before a verdict. | 7.6, 7.7 | paragraph |
| 553 | Limits and risks | The name DeepSeek is provenance, not a supplier. | 7.4 | paragraph |
| 554 | Limits and risks | This repository is a fork of an open-source agent harness that DeepSeek AI publishes under the MIT licence, which is why its name and its package scope carry DeepSeek; DeepSeek AI has not built, reviewed or endorsed Daliesk. | 7.4 | paragraph |
| 555 | Limits and risks | No shift, review or intake request goes to a DeepSeek endpoint: they go to Anthropic, as the next item states. | 7.4 | paragraph |
| 556 | Limits and risks | Only the Proving Ground bench has run open-weight models, DeepSeek’s among them, through OpenRouter. | 7.4 | sentence |
| 557 | Limits and risks | A client’s code would leave the machine. | 7.8 | paragraph |
| 558 | Limits and risks | Every model request, with the files a department reads, goes to Anthropic under the operator’s Claude Code login, and the session logs and transcripts are published with a public repository. | 7.8 | sentence |
| 559 | Limits and risks | The requirements in section 5 come first. | 7.8 | paragraph |
| 560 | Limits and risks | No person signs. | 7.9 | paragraph |
| 561 | Limits and risks | The engine decides each shift’s spec freeze and release itself, and no person approves a change before it is pushed; the 5 records that hold sign-off events label the engine’s decisions with a principal of the kind “human”. | 7.9 | sentence |
| 562 | Limits and risks | Data-use terms are not yet pinned on delivery work. | 7.10 | paragraph |
| 563 | Limits and risks | Sessions that pin terms: code-safety 0 of 114, shift 0 of 141, intake 0 of 43. | 7.10 | sentence |
| 564 | Limits and risks | One vendor. | 7.11 | paragraph |
| 565 | Limits and risks | 99% of the recorded sessions that made a model request ran on one route, claude-code (2,611 of 2,640); a route’s usage limit halts a shift. | 7.11 | sentence |
| 566 | Limits and risks | The benchmark is narrow. | 7.12, 7.13 | paragraph |
| 567 | Limits and risks | The tasks are written in-house; the harness measured runs an eight-tool build rather than the full shipped composition; and no harness change has been promoted by a frozen pair. | 7.12, 7.13 | sentence |
| 568 | Limits and risks | Security recall is read on training applications. | 7.14 | paragraph |
| 569 | Limits and risks | The documented-defect targets are public, intentionally vulnerable applications; the checklist gain may not transfer; the review of this repository’s own code confirmed none of its findings and missed a defect its triage found. | 7.14 | sentence |
| 570 | Limits and risks | A developer preview. | 7.15 | paragraph |
| 571 | Limits and risks | The harness underneath is in developer preview and will change incompatibly. | 7.15 | sentence |
| 572 | Roadmap and engagement | The work that closes the limits above, and a proposed way to start with a client. | none | none |
| 573 | Roadmap and engagement | Data handling before any client work. | 8.1 | paragraph |
| 574 | Roadmap and engagement | Serve the departments from an Anthropic API organisation under a data processing agreement with zero data retention, keep the records in a private repository, and pin data-use terms on every session. | 8.1 | sentence |
| 575 | Roadmap and engagement | Sign-off and isolation. | 8.2 | paragraph |
| 576 | Roadmap and engagement | Have a person sign each release after the certificate, under a principal the engine does not configure; run shift departments under the sandbox the bench already uses. | 8.2 | sentence |
| 577 | Roadmap and engagement | Unattended delivery, measured. | 8.3 | paragraph |
| 578 | Roadmap and engagement | Clear the doc-sync, coverage and coverage-bench checks that halted the scheduled cycles’ tickets and keep Branch CI green, then count what cycles ship without an operator, in the table of section 3. | 8.3 | sentence |
| 579 | Roadmap and engagement | Evidence that others can check. | 8.2 | paragraph |
| 580 | Roadmap and engagement | Measure on public suites and on private tasks no model has seen, with more cells per arm, before promoting any harness change. | 8.2 | sentence |
| 581 | Roadmap and engagement | More than one model vendor. | 8.2 | paragraph |
| 582 | Roadmap and engagement | Run the same cells on more routes, so a result is not one vendor’s. | 8.2 | sentence |
| 583 | Roadmap and engagement | Full CI coverage. | 8.4 | paragraph |
| 584 | Roadmap and engagement | Compose the Windows and primary lanes this fork lacks, so the vacant judge seats rule on real runs. | 8.4 | sentence |
| 585 | Roadmap and engagement | Data handling, terms and scope | none | none |
| 586 | Roadmap and engagement | An Anthropic API organisation for the engagement under a data processing agreement with zero data retention; a private repository for the records; the data-use terms each session will pin; and the people who sign. | 8.1 | sentence |
| 587 | Roadmap and engagement | A code-safety review of a codebase the client selects | none | none |
| 588 | Roadmap and engagement | Six departments, each finding checked at the line it cites, the report with executive summaries in French and English; recall read by planting defects in a copy. | 8.5 | sentence |
| 589 | Roadmap and engagement | On the reference application one review took up to 28.8 min. | 8.6 | sentence |
| 590 | Roadmap and engagement | Supervised shifts on an agreed queue | none | none |
| 591 | Roadmap and engagement | Tickets under the client’s own acceptance commands, a person signing each release, measured as this briefing measures: checks, reviews, CI verdicts, tokens and time per ticket. | 8.7 | sentence |
| 592 | Roadmap and engagement | Decision | none | none |
| 593 | Roadmap and engagement | Continue, widen or stop on the measured record, not on this document. | none | none |
| 594 | Inputs and verification | Every figure above was computed by pnpm run enterprise:briefing from these inputs. | A.1 | sentence |
| 595 | Inputs and verification | For a directory, the digest covers the list of every file read under it with that file’s own SHA-256. | A.1 | paragraph |
| 596 | Inputs and verification | data/code-safety \| 143 \| 57,279,997 \| e8c8a775e9bae5e6 | A.1 | heading |
| 597 | Inputs and verification | data/code-safety/comparisons/2026-09-22-nodegoat \| 4 \| 28,978 \| b76548dc0e54b316 | A.1 | heading |
| 598 | Inputs and verification | data/code-safety/targets \| 2 \| 13,389 \| 887633e5b05335fd | A.1 | heading |
| 599 | Inputs and verification | data/enterprise/cycles \| 27 \| 38,560 \| d9c4b903410915c3 | A.1 | heading |
| 600 | Inputs and verification | data/enterprise/intake \| 75 \| 4,071,490 \| 39caed08e093e338 | A.1 | heading |
| 601 | Inputs and verification | data/enterprise/ledger.jsonl \| 1 \| 392,107 \| d34e217428e23822 | A.1 | heading |
| 602 | Inputs and verification | data/enterprise/roster.json \| 1 \| 136,962 \| fd0279b17e1807a8 | A.1 | heading |
| 603 | Inputs and verification | data/enterprise/shift-starts.jsonl \| 1 \| 5,469 \| 206f58a253bb4c4a | A.1 | heading |
| 604 | Inputs and verification | data/enterprise/shifts \| 201 \| 15,486,009 \| 838a18c4c49b5892 | A.1 | heading |
| 605 | Inputs and verification | data/enterprise/tickets \| 58 \| 198,713 \| 2e422894cae2a04e | A.1 | heading |
| 606 | Inputs and verification | data/proving-ground \| 3,149 \| 395,021,203 \| 17abd6e0c61e856c | A.1 | heading |
| 607 | Inputs and verification | data/proving-ground/folds \| 14 \| 61,768 \| 1bcb94a44d402448 | A.1 | heading |
| 608 | Inputs and verification | data/transcripts/live/enterprise-cycles \| 123 \| 164,632 \| d3a9689221a28065 | A.1 | heading |
| 609 | Inputs and verification | examples/headless-agent/tests/fixtures/proving-ground-bench/environments \| 44 \| 171,312 \| 085622d1978d280e | A.1 | heading |
| 610 | Inputs and verification | Open its source note: it names the paths read and the computation. | none | none |
| 611 | Inputs and verification | Open the path on the branch; the Proving Ground and code-safety records carry their own manifests with each file’s SHA-256. | none | none |
| 612 | Inputs and verification | Rebuild with pnpm run enterprise:briefing on a checkout of the branch and compare apps/command-deck/public/fixtures/briefing.json. | none | none |
| 613 | Inputs and verification | Read the claims register, briefing-claims.md: every sentence of this page with the notes it cites. | A.2 | sentence |

## Notes

| Note | Computation | Read from |
| --- | --- | --- |
| C.1 | The shift engine as its Agent Note and the enterprise README describe it: a worktree per ticket, the ticket’s acceptance checks, a separate reviewer given the diff, the commit messages and the check output, one commit per ticket pushed to the development branch, Branch CI on the pushed tip, and the record each step leaves. | `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md`, `data/enterprise/README.md` |
| 1.1 | Tickets any ticket line of which names a shipped commit, whatever the order of their lines. | `data/enterprise/ledger.jsonl` |
| 1.2 | Tickets shipped by the ledger lines of the shifts the operator started, directly or through a cycle. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles`, `data/transcripts/live/enterprise-cycles`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 1.3 | Tickets shipped by the ledger lines of the shifts of the cycles the scheduler started. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles`, `data/transcripts/live/enterprise-cycles`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 1.4 | Cycles whose record states scheduler, or else that the captured scheduler log reports running, or the first to start at or after a slot it announced. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles`, `data/transcripts/live/enterprise-cycles`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 1.5 | Runs of scripts/enterprise-cycle.sh the branch names, by a cycle commit's subject (git log), a ledger function line, a cycle record or a captured cycle log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles`, `data/transcripts/live/enterprise-cycles`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 1.6 | Shipped commits with a Branch CI run on exactly that commit, rather than on a later commit that contains it. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 1.7 | counts.occupied: seats with at least one attributed recorded session or one ledger line naming them. | `data/enterprise/roster.json` |
| 1.8 | counts.defined: the seats the roster defines. | `data/enterprise/roster.json` |
| 1.9 | Tickets no ledger line shipped and whose latest line records no reject verdict, or that have no line. | `data/enterprise/tickets`, `data/enterprise/ledger.jsonl` |
| 1.10 | The cycle and the scheduler as their scripts document them: one cycle every 2 hours, at 13 minutes past every even UTC hour, or when the operator starts one; intake when fewer than 8 tickets are open; a shift over the next 2 open tickets. These are the scripts’ defaults. | `data/enterprise/README.md`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 1.11 | Every cycle the branch names and every shift record outside all of them; a cycle's shifts are those its record lists, or the shift records that start between its start and the next cycle's (and before its shift step ended, when its captured log states that step); per unit, the tickets its shift records name, the ledger lines of those shifts by status, the named tickets no line records, and the lines' tokens. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles`, `data/transcripts/live/enterprise-cycles`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 1.12 | Commit 7bd419444 (29 Sep 2026, 06:45 UTC) states that the engine’s three push rounds for shift 001527-881f were refused and that the operator cherry-picked the assembled commit from the kept clone as 3d5210654; commit dae1babd0 changed the ledger line’s shipped commit to cba8e46823, the commit the branch carries. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-001527-881f` |
| 2.1 | Per division: seats defined; seats with an attributed session or a ledger line; seats whose status is active. | `data/enterprise/roster.json` |
| 2.2 | How each division is engaged: the functions table and the cycle in the enterprise README, and the divisions that hold tickets in the queue README. | `data/enterprise/README.md`, `data/enterprise/tickets/README.md` |
| 2.3 | The shift engine as its Agent Note and the enterprise README describe it, step by step, with the record each step leaves. | `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md`, `data/enterprise/README.md`, `data/enterprise/tickets/README.md` |
| 3.1 | Every cycle the branch names and every shift record outside all of them; a cycle's shifts are those its record lists, or the shift records that start between its start and the next cycle's (and before its shift step ended, when its captured log states that step); per unit, the tickets its shift records name, the ledger lines of those shifts by status, the named tickets no line records, and the lines' tokens. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles`, `data/transcripts/live/enterprise-cycles`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 3.2 | Started by: operator. It started before scripts/enterprise-cycle.sh reached the branch (2026-09-28T20:10:45.000Z); a shift outside a cycle is started by hand with pnpm run enterprise -- shift. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-28-171951-516d` |
| 3.3 | Started by: operator. It started before scripts/enterprise-cycle.sh reached the branch (2026-09-28T20:10:45.000Z); a shift outside a cycle is started by hand with pnpm run enterprise -- shift. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-28-182951-78a6` |
| 3.4 | Started by: operator. It started before scripts/enterprise-scheduler.sh reached the branch (2026-09-28T20:41:16.000Z), so the scheduler cannot have started it. | `data/enterprise/ledger.jsonl`, `data/enterprise/ledger.jsonl`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.5 | Started by: scheduler. The captured scheduler log reports running the cycle whose log it stamped 2026-09-28T22:13:00.000Z. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-28-221520-e979`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_cycle-20260928T221300Z.log-932c179ac5`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.6 | Started by: unknown. Its cycle record names no starter, as records written before the field do not, and no captured scheduler log reports running it. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-001527-881f`, `data/enterprise/cycles/cycle-20260929T001517Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T001517Z.log-e8b966e567`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.7 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-021357-6546`, `data/enterprise/cycles/cycle-20260929T021318Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T021318Z.log-daa1d3ea17`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.8 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-041341-222d`, `data/enterprise/cycles/cycle-20260929T041300Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T041300Z.log-18b903f95f`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.9 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-061342-191b`, `data/enterprise/cycles/cycle-20260929T061300Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T061300Z.log-90da8cbdda`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.10 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-081308-24b5`, `data/enterprise/cycles/cycle-20260929T081300Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T081300Z.log-0571b3c174`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.11 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-101309-c95c`, `data/enterprise/cycles/cycle-20260929T101300Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T101300Z.log-2a33c8237b`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.12 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-121310-3eae`, `data/enterprise/cycles/cycle-20260929T121300Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T121300Z.log-56cf41c17d`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.13 | Started by: scheduler. The captured scheduler log announced the slot 2026-09-29T14:13:00.000Z, and this is the first cycle to start at or after it. | `data/enterprise/ledger.jsonl`, `data/enterprise/shift-starts.jsonl`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T141300Z.log-391c6f7548`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.14 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-161311-58c9`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles/cycle-20260929T161300Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T161300Z.log-b810ae2bd6`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.15 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-201313-0965`, `data/enterprise/cycles/cycle-20260929T201301Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T201301Z.log-d6ab0a5cd0`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.16 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-09-29-221307-dd9a`, `data/enterprise/cycles/cycle-20260929T221300Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-29/enterprise-cycles_cycle-20260929T221300Z.log-8d28f4046e`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.17 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/cycles/cycle-20260930T001300Z.json`, `data/transcripts/live/enterprise-cycles/2026-09-30/enterprise-cycles_cycle-20260930T001300Z.log-c06d26f0fa`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.18 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-011509-d34d`, `data/enterprise/cycles/cycle-20261221T011300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T011300Z.log-f8e420880e`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.19 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-021507-2d1a`, `data/enterprise/cycles/cycle-20261221T021300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T021300Z.log-50b507ce6a`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.20 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-031306-58c3`, `data/enterprise/cycles/cycle-20261221T031300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T031300Z.log-e32acc6eda`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.21 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-041305-5312`, `data/enterprise/cycles/cycle-20261221T041300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T041300Z.log-f241eb880d`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.22 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-051414-2edc`, `data/enterprise/cycles/cycle-20261221T051300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T051300Z.log-d9012f86fc`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.23 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-061518-112f`, `data/enterprise/cycles/cycle-20261221T061300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T061300Z.log-05b6f1a280`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.24 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-071434-4a05`, `data/enterprise/cycles/cycle-20261221T071300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T071300Z.log-9487d5078d`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.25 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-081305-4d92`, `data/enterprise/cycles/cycle-20261221T081300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T081300Z.log-5ac2ed4cf5`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.26 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-091531-5a88`, `data/enterprise/cycles/cycle-20261221T091300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T091300Z.log-4d0035e7d0`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.27 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-101307-4c6b`, `data/enterprise/cycles/cycle-20261221T101300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T101300Z.log-747bbc5e7a`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.28 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-121310-6ac5`, `data/enterprise/cycles/cycle-20261221T121300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T121300Z.log-4988abee77`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.29 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-131308-4749`, `data/enterprise/cycles/cycle-20261221T131300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T131300Z.log-1219318e48`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.30 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-141628-08ae`, `data/enterprise/cycles/cycle-20261221T141300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T141300Z.log-0dd8916301`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.31 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-161755-225a`, `data/enterprise/cycles/cycle-20261221T161300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T161300Z.log-d2b970f195`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.32 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-181518-9843`, `data/enterprise/cycles/cycle-20261221T181300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T181300Z.log-3db38619a6`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.33 | Started by: scheduler. Its cycle record states scheduler: the cycle script records scheduler when scripts/enterprise-scheduler.sh is its parent process, and operator otherwise. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-191517-1764`, `data/enterprise/cycles/cycle-20261221T191300Z.json`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T191300Z.log-48f91c76ed`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.34 | Started by: scheduler. The captured scheduler log announced the slot 2026-12-21T20:13:00.000Z, and this is the first cycle to start at or after it. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts/2026-12-21-201558-cdf6`, `data/transcripts/live/enterprise-cycles/2026-12-21/enterprise-cycles_cycle-20261221T201300Z.log-54f05af217`, `data/transcripts/live/enterprise-cycles/2026-09-28/enterprise-cycles_scheduler.log-3a345e4a9b` |
| 3.35 | What the container resets of 2026-09-28 erased, stated from commits and files on the branch: the shift the 22:07Z reset interrupted, and why no line or record of it exists. | `data/transcripts/LOSSES.md` |
| 3.36 | Each shift record's result.json and manifest.json: the tickets worked, the tickets shipped, the start and the end, and the reason a partial record gives. | `data/enterprise/shifts` |
| 3.37 | The line that shipped each ticket any line of which names a shipped commit, with the queue file's title, the seat's name, the shift record's base commit and the review session's tool calls. | `data/enterprise/ledger.jsonl`, `data/enterprise/tickets`, `data/enterprise/shifts`, `data/enterprise/roster.json` |
| 3.38 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 1d6a5d343 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.39 | The shift engine note: the first shipped commit edited a README pair without re-recording its pairing record; the queue policy’s documentation gate now runs that check in the department, the integration and the recertification. | `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md` |
| 3.40 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains cba8e4682 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.41 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains b157e0908 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.42 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains e086cb101 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.43 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 816997324 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.44 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 84651be1b (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.45 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains c7c51334d (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.46 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 35b39deec (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.47 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains ec3b46541 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.48 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 8a15f0aaa (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.49 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 8c13c85b1 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.50 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 315249a01 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.51 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains ed0ad65af (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.52 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains bd93bfbeb (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.53 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 69c4426de (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.54 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains cbb4a77fd (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.55 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 7dfd29fc1 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.56 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 923f2fd31 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.57 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains a95830f6f (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.58 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 7a0dccd45 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.59 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 1e174819f (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.60 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 995cfbff8 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.61 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 4b18f20fb (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.62 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 1d5ba4b9a (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.63 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 95ecc9b78 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.64 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 5384a75ff (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.65 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 13e26e3f0 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.66 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 58cfed953 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.67 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 3ef1e5597 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.68 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains a188086cc (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.69 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains ea23b6be3 (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.70 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 3d8681fed (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.71 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains 5f548b93d (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.72 | The Branch CI runs of claude/coding-agent-harness-u9l4gt: the earliest run whose commit contains a3d6159fe (git merge-base --is-ancestor), the run on the shift's base commit, and the earliest successful run containing it; failed gates read from each failed job's log. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.73 | Every Branch CI run of claude/coding-agent-harness-u9l4gt, oldest first, with its conclusion. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.74 | Completed Branch CI runs of claude/coding-agent-harness-u9l4gt. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 3.75 | Per division: seats defined; seats with an attributed session or a ledger line; seats whose status is active. | `data/enterprise/roster.json` |
| 3.76 | The vacancy table: five judge seats whose CI lanes this fork does not run and five observer seats whose backends nothing here composes. | `data/enterprise/README.md`, `.agents/notes/implemented/architecture/2026-09-28-enterprise-functions-and-occupancy.md` |
| 4.1 | Environment directories carrying a task.json. | `examples/headless-agent/tests/fixtures/proving-ground-bench/environments` |
| 4.2 | Distinct domain fields of those task.json files. | `examples/headless-agent/tests/fixtures/proving-ground-bench/environments` |
| 4.3 | Records whose result.json carries a verdict, an interval and at least one paired cell. | `data/proving-ground` |
| 4.4 | Frozen pairs whose current verdict (a re-read fold's when one exists) is promote or reject. | `data/proving-ground` |
| 4.5 | Each frozen pair's result.json: delta, interval and verdict as recorded, certificates per arm as the sum of each cell's rate times its pairs, and a re-read fold's reading when one exists. | `data/proving-ground`, `data/proving-ground/folds` |
| 4.6 | The results note: two sealed runs of the same arm agree on 15 of 16 cells, so a paired delta of one cell in sixteen is inside one arm’s own variation, and sixteen cells give an interval no narrower than about ±0.19. | `.agents/notes/proposed/architecture/2026-09-08-hypothesis-program-results.md` |
| 4.7 | Each record's findings.json read against its target's ground truth: an issue is found when a finding cites its file within three lines of its range or of an alsoAt location. | `data/code-safety`, `data/code-safety/targets` |
| 4.8 | Each tier's findings read against the ground truth by the same three-line rule; the single model's cost and time from its own metadata; the enterprise tier's from its record's manifest. | `data/code-safety/comparisons/2026-09-22-nodegoat`, `data/code-safety/targets/nodegoat.ground-truth.json` |
| 4.9 | The comparison’s authored reading: the tiers, the gap list and the three improvement iterations with their decisions. | `data/code-safety/comparisons/2026-09-22-nodegoat/README.md` |
| 4.10 | NodeGoat records read against the 18-issue ground truth. | `data/code-safety`, `data/code-safety/targets/nodegoat.ground-truth.json` |
| 4.11 | The record's seeded-recall reading as seeded-recall.mjs wrote it: planted canaries caught by the three-line rule, with a Wilson 95% interval. | `data/code-safety/2026-09-28-dsh-self-review/seeded-recall.json` |
| 4.12 | The code-safety README: three of the eight planted sites wrap an already narrowed value and carry no reachable defect; on the five that do, the review caught five. | `data/code-safety/README.md` |
| 4.13 | Where a reviewed codebase and its records go: each movement of the data with the file that shows it, the terms of each destination, and what a client engagement needs first. | `docs/client/data-handling.md` |
| 5.1 | A shift clones the development branch into a scratch directory, gives each department its own worktree of that clone, points the clone’s push address at an unreachable URL, and pushes once from it at the end. | `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md`, `data/enterprise/README.md` |
| 5.2 | The shift’s and the intake’s Claude Code overlays route every department, reviewer and coordinator through the operator’s own authenticated Claude Code installation; the route serves each model request as one query to it, whose prompt carries the conversation, tool results included. | `examples/headless-agent/tests/fixtures/enterprise-shift/overlays/claude-code.cordis.yml`, `examples/headless-agent/tests/fixtures/enterprise-intake/overlays/claude-code.cordis.yml`, `packages/llm/llm-claude-code/README.md` |
| 5.3 | A shift commits its record, result.json, manifest.json and every session log, with its ledger lines, and pushes it to the development branch. | `data/enterprise/README.md`, `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md` |
| 5.4 | The live capture appends what is new in every Claude Code project directory (the operator’s session and its subagents, and the sessions of departments, reviewers and intake coordinators), the shifts’ session directories and the cycle logs, masks credential-shaped strings, and pushes the result every 5 minutes. | `data/transcripts/README.md`, `scripts/transcripts-capture.sh` |
| 5.5 | The visibility field of GitHub's answer to GET /repos/LBJLincoln/deepseek-harness. | <https://github.com/LBJLincoln/deepseek-harness> |
| 5.6 | Data-use terms pinned to a session at creation (client, agreement, purposes, residency, retention, redaction profile); the curator refuses to export without a redaction profile and withholds sessions whose terms do not admit the purpose. | `packages/governance/data-use/README.md`, `packages/governance/curator/README.md` |
| 5.7 | The local sandbox provider: bubblewrap, then Landlock on Linux, Seatbelt on macOS, a restricted token on Windows; an unusable runner fails with SANDBOX_UNAVAILABLE rather than running unconfined. | `packages/sandbox/sandbox-local/README.md`, `packages/sandbox/sandbox-policy/README.md` |
| 5.8 | Since 2026-09-08 09:25 UTC every bench cell is sealed: an empty directory is mounted over the run directory with only the cell’s workspace bound back in. | `.agents/notes/proposed/architecture/2026-09-08-hypothesis-program-results.md`, `data/proving-ground/README.md` |
| 5.9 | The shift README’s section on what is confined states that the unreachable push URL contains a mistaken push and is not a sandbox, that nothing controls network egress, and that a department’s shell reads whatever the host user can. The shift composition runs shell commands through the local bash provider, not the sandbox; each department works in its own worktree of a scratch clone and pushes through an origin whose push URL is unreachable; the Claude Code overlay states the edits and version-control commands a department may run without a prompt. | `examples/headless-agent/tests/fixtures/enterprise-shift/cordis.yml`, `examples/headless-agent/tests/fixtures/enterprise-shift/overlays/claude-code.cordis.yml`, `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md`, `examples/headless-agent/tests/fixtures/enterprise-shift/README.md` |
| 5.10 | The read barrier: implementer and judge sessions are denied the validator-owned tree; the filesystem capability enforces the decision where it opens a path. | `packages/verification/read-barrier/README.md`, `packages/fs/fs-read-barrier/README.md` |
| 5.11 | The sum of denials, the reads the read barrier refused, over the manifest.json of every code-safety record. | `data/code-safety` |
| 5.12 | Commit 3291b6402 (29 Sep 2026, 10:15 UTC) holds a rejected ticket for triage; ledger line 167 records T-0019 rejected on 28 Sep at 18:19 UTC, before that commit, and a later line records it shipped; every review session ran sonnet through Claude Code, as the departments did. The shift’s reviewer: a fresh session with no parent and no seed, the judge preset, an empty working directory, and a history of the ticket and the evidence only; since the second shift every tool is restricted away from it; it runs on the route and model of the composition’s enterprise-review-model entry, configured apart from the departments’, and a rejected ticket is held for a person rather than reviewed again. | `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md`, `.agents/notes/implemented/architecture/2026-09-29-enterprise-review-independence.md`, `packages/verification/judge/README.md`, `data/enterprise/ledger.jsonl` |
| 5.13 | Per shift: its review-*.jsonl session logs and the tool/call events they record. | `data/enterprise/shifts` |
| 5.14 | Every ticket line whose review approved or rejected, with the reviewer it names and the route, model and tool calls of its review log; then every review log of a shift record no ticket line names, with the verdict line of its last answer; a rejection is overturned when a later line of the ticket shipped, and a shipped approval lists the later commits that name its commit and change a file in a directory it changed. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts` |
| 5.15 | Ticket lines whose review verdict is approve. | `data/enterprise/ledger.jsonl` |
| 5.16 | Review logs in a shift record whose session no ticket line names and whose last answer states a verdict. | `data/enterprise/shifts` |
| 5.17 | Ticket lines with an approving or rejecting review that name the reviewer's route and model. | `data/enterprise/ledger.jsonl` |
| 5.18 | Rejections, on a ticket line or in a shift record's review log, of a ticket a later ticket line shipped. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts` |
| 5.19 | Approving ticket lines whose shipped commit a later commit on the branch names in its message while changing a file in a directory the shipped commit changed (git log). | `data/enterprise/ledger.jsonl` |
| 5.20 | What a code-safety record proves: every released finding existed at the line it cites, in the locked tree, when the committed examiner ran over the merged head. | `data/code-safety/README.md`, `examples/headless-agent/tests/fixtures/program-code-safety/README.md` |
| 5.21 | Code-safety records whose manifest.json states verifier.exitCode 0: the committed examiner found every cited line as cited. | `data/code-safety` |
| 5.22 | The sign-off plugin records a person’s signature, with the principal, the artefact’s SHA-256 and the evidence, and never authenticates it; unattended shifts and intakes compose no sign-off plugin and record their spec freeze and release as decisions of a machine principal, with no human release gate. | `packages/governance/signoff/README.md`, `examples/headless-agent/tests/fixtures/enterprise-shift/README.md`, `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md` |
| 5.23 | Every signoff/recorded event in the shift and intake records' session logs, with its transition, principal id, declared kind and time, and every entry of the decisions their result.json states, with its transition, principal id and kind. | `data/enterprise/shifts`, `data/enterprise/intake` |
| 5.24 | Session logs under each family's sessions/ directories, and those carrying a dataUse/terms event. | `data/proving-ground`, `data/code-safety`, `data/enterprise/shifts`, `data/enterprise/intake` |
| 5.25 | Code-safety records replace private key material and example cloud keys before commit and list the files touched under redactions; a shift record cuts credential-shaped strings from its session logs and counts them; the live capture masks credential-shaped strings. | `data/code-safety/README.md`, `data/enterprise/README.md`, `data/transcripts/README.md` |
| 5.26 | Code-safety records whose manifest.json lists under redactions.files at least one file in which key material was replaced before commit. | `data/code-safety` |
| 5.27 | The sum of redacted, the credential-shaped strings cut from each shift record. | `data/enterprise/shifts` |
| 5.28 | The ledger gate refuses a push that edits, removes or inserts a committed ledger line from commit 580d9e688 (29 Sep 2026, 10:54 UTC); its commit message lists the edits before it: commit dae1babd0 (29 Sep 2026, 06:45 UTC) rewrote the shipped commit of T-0007 in place, and d46e02bd9, d1aec806b, 1f669dbf9 and 8a4dd9c02 inserted lines (git log -p data/enterprise/ledger.jsonl). A shift record holds result.json, manifest.json with every file’s SHA-256 and every session log; each ticket commit names the shift, ticket, seat, program and sessions; model-visible input is logged, except the sessions LOSSES.md records as lost. | `data/enterprise/README.md`, `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md`, `AGENTS.md`, `data/enterprise/ledger.jsonl`, `data/transcripts/LOSSES.md` |
| 5.29 | Lines the ledger reader accepted. | `data/enterprise/ledger.jsonl` |
| 5.30 | evidence.sessions: the session logs of the committed records the roster read. | `data/enterprise/roster.json` |
| 5.31 | The full data flow of a review: each movement of the data with the file that shows it, the terms of each destination, what the repository does not record about them, and what a client engagement needs first. | `docs/client/data-handling.md` |
| 6.1 | Unknown: the ledger records tokens and seconds; the route is a flat-rate subscription and no record carries a price per ticket. Currency per shipped ticket. | `data/enterprise/ledger.jsonl` |
| 6.2 | Mean of the tokens field over the 39 shipped tickets' lines: department and review model tokens. | `data/enterprise/ledger.jsonl` |
| 6.3 | Mean of the seconds field over the 39 shipped tickets' lines: department and review time. | `data/enterprise/ledger.jsonl` |
| 6.4 | Mean of endedAt minus startedAt over the 21 shift records that shipped a ticket: from the clone to the push. | `data/enterprise/shifts/2026-09-28-182951-78a6/manifest.json`, `data/enterprise/shifts/2026-09-29-001527-881f/manifest.json`, `data/enterprise/shifts/2026-09-29-101309-c95c/manifest.json`, `data/enterprise/shifts/2026-09-29-121310-3eae/manifest.json`, `data/enterprise/shifts/2026-09-29-161311-58c9/manifest.json`, `data/enterprise/shifts/2026-09-29-221307-dd9a/manifest.json`, `data/enterprise/shifts/2026-12-21-011509-d34d/manifest.json`, `data/enterprise/shifts/2026-12-21-021507-2d1a/manifest.json`, `data/enterprise/shifts/2026-12-21-031306-58c3/manifest.json`, `data/enterprise/shifts/2026-12-21-051414-2edc/manifest.json`, `data/enterprise/shifts/2026-12-21-061518-112f/manifest.json`, `data/enterprise/shifts/2026-12-21-071434-4a05/manifest.json`, `data/enterprise/shifts/2026-12-21-081305-4d92/manifest.json`, `data/enterprise/shifts/2026-12-21-091531-5a88/manifest.json`, `data/enterprise/shifts/2026-12-21-101307-4c6b/manifest.json`, `data/enterprise/shifts/2026-12-21-131308-4749/manifest.json`, `data/enterprise/shifts/2026-12-21-141628-08ae/manifest.json`, `data/enterprise/shifts/2026-12-21-161755-225a/manifest.json`, `data/enterprise/shifts/2026-12-21-181518-9843/manifest.json`, `data/enterprise/shifts/2026-12-21-191517-1764/manifest.json`, `data/enterprise/shifts/2026-12-21-201558-cdf6/manifest.json` |
| 6.5 | The smallest elapsedSeconds over the manifest.json of every code-safety record. | `data/code-safety` |
| 6.6 | The tokens and seconds fields of each shipped ticket's line: the department's and the review's model tokens and time. | `data/enterprise/ledger.jsonl` |
| 6.7 | Each tier's findings read against the ground truth by the same three-line rule; the single model's cost and time from its own metadata; the enterprise tier's from its record's manifest. | `data/code-safety/comparisons/2026-09-22-nodegoat`, `data/code-safety/targets/nodegoat.ground-truth.json` |
| 7.1 | Tickets shipped by the ledger lines of the shifts the operator started, directly or through a cycle. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles`, `data/transcripts/live/enterprise-cycles`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 7.2 | Tickets shipped by the ledger lines of the shifts of the cycles the scheduler started. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles`, `data/transcripts/live/enterprise-cycles`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 7.3 | What the container resets of 2026-09-28 erased, stated from commits and files on the branch. | `data/transcripts/LOSSES.md` |
| 7.4 | The README's provenance paragraph and its account of which models ran: every enterprise ticket line records Claude Code or no model, every intake and code-safety review ran on Claude Code, and the bench's tier 2 ran free open-weight models through OpenRouter. | `README.md`, `LICENSE`, `data/enterprise/ledger.jsonl` |
| 7.5 | The shift composition names the local bash and subprocess providers and no sandbox provider. | `examples/headless-agent/tests/fixtures/enterprise-shift/cordis.yml`, `examples/headless-agent/tests/fixtures/enterprise-shift/overlays/claude-code.cordis.yml` |
| 7.6 | Completed runs whose conclusion is success. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 7.7 | Shipped commits with a Branch CI run on exactly that commit, rather than on a later commit that contains it. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, <https://github.com/LBJLincoln/deepseek-harness/actions/workflows/branch-ci.yml> |
| 7.8 | The departments’ route is the operator’s Claude Code installation, and the live capture publishes the operator’s and the departments’ transcripts to the branch. | `examples/headless-agent/tests/fixtures/enterprise-shift/overlays/claude-code.cordis.yml`, `packages/llm/llm-claude-code/README.md`, `data/transcripts/README.md` |
| 7.9 | Every signoff/recorded event in the shift and intake records' session logs, with its transition, principal id, declared kind and time, and every entry of the decisions their result.json states, with its transition, principal id and kind. | `data/enterprise/shifts`, `data/enterprise/intake` |
| 7.10 | Session logs under each family's sessions/ directories, and those carrying a dataUse/terms event. | `data/proving-ground`, `data/code-safety`, `data/enterprise/shifts`, `data/enterprise/intake` |
| 7.11 | evidence.routes: the recorded sessions of the committed records per provider route, attributed to a seat or not. | `data/enterprise/roster.json` |
| 7.12 | The four-goals note: every harness-loop cell on record ran an eight-tool build under a two-sentence persona, and the bench’s 44 tasks are hand-authored JavaScript programs, saturated below tier 5. | `.agents/notes/proposed/process/2026-09-22-four-goals-rethink.md` |
| 7.13 | The results note: the tasks are authored in-house; sixteen cells per arm; no frozen pair has promoted a harness change. | `.agents/notes/proposed/architecture/2026-09-08-hypothesis-program-results.md` |
| 7.14 | The comparison’s own caveat on the checklists, and the self-review’s triage: none of its findings confirmed, a Windows executable-search defect found by the triage and missed by the review. | `data/code-safety/comparisons/2026-09-22-nodegoat/README.md`, `data/code-safety/targets/README.md` |
| 7.15 | The repository README: DeepSeek Harness is in developer preview, with compatibility-breaking changes to come. | `README.md` |
| 8.1 | The dataUse/terms fields a session pins at creation: client, agreement, purposes, residency, retention and redaction profile. | `packages/governance/data-use/README.md` |
| 8.2 | The four-goals note’s proposal: task supply first (public suites, the completion family, a SWE-bench subset), more than one route, and a release signature recorded after the certificate by a principal the driver did not invent. | `.agents/notes/proposed/process/2026-09-22-four-goals-rethink.md` |
| 8.3 | Every cycle the branch names and every shift record outside all of them; a cycle's shifts are those its record lists, or the shift records that start between its start and the next cycle's (and before its shift step ended, when its captured log states that step); per unit, the tickets its shift records name, the ledger lines of those shifts by status, the named tickets no line records, and the lines' tokens. | `data/enterprise/ledger.jsonl`, `data/enterprise/shifts`, `data/enterprise/shift-starts.jsonl`, `data/enterprise/cycles`, `data/transcripts/live/enterprise-cycles`, `scripts/enterprise-cycle.sh`, `scripts/enterprise-scheduler.sh` |
| 8.4 | The vacancy table names what changes when a Windows runner, a primary pool, an OTLP collector or a session store is composed. | `data/enterprise/README.md` |
| 8.5 | Seeded-defect recall: plant known defects in a copy of a target without telling the review, and read the share it catches within three lines, with a Wilson interval. | `data/code-safety/README.md`, `data/code-safety/tools/seed-defects.mjs` |
| 8.6 | The largest elapsedSeconds over the manifest.json of every code-safety record. | `data/code-safety` |
| 8.7 | The ticket validator takes its queue policy as a parameter: this repository’s policy mandates its typecheck and coverage runs; the open policy mandates nothing beyond the ticket’s own checks. | `scripts/enterprise-tickets.ts`, `.agents/notes/implemented/architecture/2026-09-28-enterprise-shift-engine.md` |
| A.1 | The inputs field of briefing.json: per input set, the files the builder read, their bytes, and the SHA-256 of the file or of the listing of the files under a directory. | `apps/command-deck/public/fixtures/briefing.json` |
| A.2 | The claims register the builder writes beside briefing.json: every sentence of this page with the notes it cites, rendered from the same data. | `apps/command-deck/public/fixtures/briefing-claims.md`, `scripts/enterprise-briefing-claims.ts` |
