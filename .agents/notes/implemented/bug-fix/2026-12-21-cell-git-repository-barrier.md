# Agent Note: Bench cells reach neither the harness repository nor the operator's Git configuration

Status: implemented

English | [中文](2026-12-21-cell-git-repository-barrier.zh.md)

## Problem

The [cell git boundary request](../../../../data/enterprise/requests/2026-12-21-cell-git-boundary.md) requires that a Proving Ground cell's `git` commands do not reach the harness repository. The bench's `git-boundary.ts` met it only while a command's working directory stayed below the runs root: it put `<checkout>/.proving-ground/runs` in `GIT_CEILING_DIRECTORIES`, and Git applies a ceiling only to directories strictly below it. A cell that ran `cd ../..` stood on the runs root itself, and `git rev-parse --show-toplevel` there printed the checkout root with exit 0; `cd <checkout>` did the same, and `git -C <checkout> log` read the harness history from anywhere, because the confined shell's read-only bind of `/` refuses writes, not reads. `read-barrier-checkout.ts` now denies an ordinary checkout, `.git` included, to cells; a worktree checkout's `.git` is a file naming a Git directory outside the checkout, which that denial does not reach.

A cell's Git also read the operator's global configuration. In the nightly container that configuration names the operator's identity and signs every commit through a program under `/tmp`, which the `workspace-write` sandbox replaces with an empty tmpfs, so `git commit` in a repository the task initialised failed with `fatal: cannot exec '/tmp/code-sign'`.

## Decision

`git-boundary.ts` injects `readBarrier` and applies three effects. It registers the harness repository's Git directory with `ctx.readBarrier.protect()`: `<checkout>/.git` when it is a directory, and for a worktree checkout the common directory its `.git` file leads to through the private directory's `commondir`. Every implementer session's sandboxed shell then sees that directory as an empty tmpfs and the file tools refuse paths inside it, so Git reports "not a git repository" from the cell, the runs root and the checkout root, and through `git -C <checkout>`, whichever checkout layout the bench runs from. It keeps the runs root in `GIT_CEILING_DIRECTORIES` for a Git that runs without a sandbox. It sets `GIT_CONFIG_GLOBAL` to the null device and `GIT_CONFIG_NOSYSTEM=1`, and sets `GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL`, `GIT_COMMITTER_NAME` and `GIT_COMMITTER_EMAIL` from the required `identity` config, which the bench's `cordis.yml` sets to a neutral name and an `.invalid` address, so a task that runs `git init` commits as that identity. Disposal withdraws the protected root and restores each variable. `read-barrier-checkout.ts` takes the checkout from `git-boundary.ts`'s `harnessCheckout()`.

## Alternatives considered

**Rely on the checkout denial alone.** It hides an ordinary checkout's `.git`, but a worktree checkout's repository lives in the common directory outside the checkout, which `git -C <main checkout>` or `git --git-dir=<common directory>` still reads.

**Move the ceiling to the checkout root or its parent.** Git never applies a ceiling to the directory it names, and the checkout root holds `.git`, so `cd <checkout>` still finds the repository; no ceiling affects `git -C`.

**Create the run root outside the checkout.** Discovery from a cell's ancestors stops, but `git -C <checkout>` still reads the repository through the read-only root bind, and every run, record and tool path that names `.proving-ground/runs` changes.

**A bench-owned configuration file in `GIT_CONFIG_GLOBAL`.** A file at global scope would let a `user.*` setting in the task's own repository outrank the bench identity, but every file in the checkout is hidden from a cell's sandbox by the checkout denial, so Git in the cell would read no file and commit with no identity.

## Consequences

A cell's `read-barrier/scope` census lists the harness Git directory among its denied directories. Every child of a bench driver process, the route's CLI included, reads neither the operator's global configuration nor the system configuration and commits as the configured identity, which outranks a `user.*` setting a task writes into its own repository. In a worktree checkout Git names that worktree's private Git directory in its "not a git repository" message. Out-of-process implementers and non-bash shells keep their own environment and sandbox.

## Verification

`examples/headless-agent/tests/fixtures/proving-ground-bench/git-boundary.spec.ts` runs `git rev-parse --show-toplevel` from the cell, from `cd ../..` and from the checkout root, and `git -C <checkout> log`, through the bwrap-confined bash executor under an implementer session's policy, and expects "not a git repository" with empty output; without the protected root the last three exit 0. It commits in a repository the cell initialised while the ambient `GIT_CONFIG_GLOBAL` names a configuration that signs through a missing program, and expects the configured identity; without the null device the commit fails. It also checks the protected root's registration and withdrawal, the environment's restoration, the refusal of a configuration without an identity, and `repositoryGitDirectory` on directory, worktree and missing layouts.
