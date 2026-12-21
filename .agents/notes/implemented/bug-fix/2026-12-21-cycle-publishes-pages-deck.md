# Agent Note: Every enterprise cycle publishes the Pages deck, and an export names its inputs

Status: implemented

English | [中文](2026-12-21-cycle-publishes-pages-deck.zh.md)

## Problem

The hosted Command Deck at <https://lbjlincoln.github.io/deepseek-harness/> is the static export on `gh-pages`. Its only automatic publisher is [`deck-pages.yml`](../../../../.github/workflows/deck-pages.yml), and GitHub has started no workflow run for the repository since 2026-10-07, so the site kept a 2026-09-30 export for 82 days. [`publish-pages.ts`](../../../../apps/command-deck/scripts/publish-pages.ts) (`pnpm --dir apps/command-deck run pages:publish`) made the publication possible from a checkout, but nothing ran it: on 2026-12-21 the branch held a roster stamped 15:53 UTC while the site served the 13:47 one, under a `LIVE` badge. The script also could not tell that the site was current. Next draws a random build id for every build and writes it into every page, so two builds of identical sources never had equal trees and every run pushed a new `gh-pages` commit and a new Pages deployment, which made running it on a schedule churn the branch.

## Decision

The [enterprise cycle](../../../../data/enterprise/README.md#the-cycle) ends with the step `pages`: after a push that succeeded, it runs `pnpm --dir apps/command-deck run pages:publish` under the cycle's heavy lock, so the site carries the roster, reports and briefing each cycle pushes. A failed push skips the step, so the site never shows data the branch lacks, and `ENTERPRISE_PAGES=0` turns it off for a checkout that must not publish. The operations collector and the deck know `pages` as the cycle's last step, at the ship station.

The export's build id is a digest of its inputs: the git tree that `apps/command-deck` (its ignore rules applied) and `pnpm-lock.yaml` have in the working tree, with the base path and feed. `next.config.mjs` takes it from `DECK_BUILD_ID`, which the script sets; it is decimal because Next refuses a build id containing `ad`, which ad blockers match. The `gh-pages` commit names it in a `Deck-Build` trailer. Before building, the script reads the branch head's trailer, and a head that names the id of the checkout's current inputs already holds their export, so nothing is built or pushed. A push the remote drops is retried after 2, 4, 8 and 16 seconds while the head is still the commit's parent; a head that moved to any other commit is a concurrent publication and the script fails instead of pushing over it. The `gh-pages` push skips the checkout's pre-push hook, which typechecks the checkout's sources for about a minute while the commit carries only their build output.

## Alternatives considered

**Ask the owner to allow GitHub Actions.** That restores `deck-pages.yml`, but it is a repository setting no agent can change, and the site stays stale until someone does. The workflow keeps working when Actions returns: it replaces the branch with one commit, the cycle's next publication is a fast-forward of that commit, and `ENTERPRISE_PAGES=0` ends the double publication.

**Compare the built files instead of the inputs.** Fixing the build id makes two builds of the same inputs in one checkout byte-identical, but the comparison still needs a build, about a minute of four cores every hour, and it depends on every chunk hash being reproducible across checkouts, which nothing guarantees. Comparing inputs answers before building and is conservative: a change to a file the build does not read, such as a test, costs one rebuild.

**Push the committed roster to the relay from the operations loop.** The live header would then follow the branch's roster within five minutes, but the Enterprise and 24 hours tabs and the briefing read fixtures baked into the export, so the site would still need the rebuild.

**Run the publication in the operations loop.** The loop ticks every 15 seconds; a minute-long build would stall the live snapshot it exists to keep fresh, and the loop's shell is read once, so the change would wait for a restart of a process the operator started.

## Consequences

The site trails the branch by one build after each cycle's push instead of by however long it is until an operator publishes, and its header still dates the roster, which is as old as the newest cycle. Each cycle that changes the deck's inputs adds one commit to `gh-pages` and one Pages deployment; a cycle that changes nothing adds neither. The cycle now pushes a second ref, and a failure there is a failed cycle step with its next action in the attention queue. Exports published before this decision carry no trailer, so the first cycle after it rebuilds and publishes once.

## Verification

`apps/command-deck/tests/publish-pages.spec.ts` publishes against a local bare remote: the commit names the export's build id, `headWithBuild` names a head with the same id and no other, the inputs' id changes with a deck file (uncommitted included), the lockfile, the base path and the feed but not with the export, a push refused once succeeds on its second attempt, a remote that keeps refusing fails after the last retry, a head moved by another publication is never overwritten, and a failing pre-push hook in the checkout does not stop the push. `scripts/enterprise-ops.spec.ts` and `apps/command-deck/tests/ops.spec.ts` place `pages` after `push` and at the ship station.
