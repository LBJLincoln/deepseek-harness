# Agent Note: Bench cells reach neither the harness repository nor the operator's Git configuration

Status: implemented

English | [中文](2026-12-21-cell-git-repository-barrier.zh.md)

## Problem

The [cell git boundary request](../../../../data/enterprise/requests/2026-12-21-cell-git-boundary.md) requires that a Proving Ground cell's `git` commands do not reach the harness repository. The bench's `git-boundary.ts` met it only while a command's working directory stayed below the runs root: it put `<checkout>/.proving-ground/runs` in `GIT_CEILING_DIRECTORIES`, and Git applies a ceiling only to directories strictly below it. A cell that ran `cd ../..` stood on the runs root itself, and `git rev-parse --show-toplevel` there printed the checkout root with exit 0; `cd <checkout>` did the same, and `git -C <checkout> log` read the harness history from anywhere, because the confined shell's read-only bind of `/` refuses writes, not reads.

A cell's Git also read the operator's global configuration. In the nightly container that configuration names the operator's identity and signs every commit through a program under `/tmp`, which the `workspace-write` sandbox replaces with an empty tmpfs, so `git commit` in a repository the task initialised failed with `fatal: cannot exec '/tmp/code-sign'`.

## Decision

`git-boundary.ts` injects `readBarrier` and applies three effects. It registers the harness repository's Git directory with `ctx.readBarrier.protect()`: `<checkout>/.git` when it is a directory, and for a worktree checkout the common directory its `.git` file leads to through the private directory's `commondir`. Every implementer session's sandboxed shell then sees that directory as an empty tmpfs and the file tools refuse paths inside it, so Git reports "not a git repository" from the cell, the runs root and the checkout root, and through `git -C <checkout>`. It keeps the runs root in `GIT_CEILING_DIRECTORIES` for a Git that runs without a sandbox. It sets `GIT_CONFIG_GLOBAL` to the configured file and `GIT_CONFIG_NOSYSTEM=1`; the bench's `cordis.yml` names [`cell.gitconfig`](../../../../examples/headless-agent/tests/fixtures/proving-ground-bench/cell.gitconfig), which holds only a neutral `user.name` and `user.email`, so a task that runs `git init` commits as that identity. A missing configuration file fails the plugin at load. Disposal withdraws the protected root and restores each variable.

## Alternatives considered

**Move the ceiling to the checkout root or its parent.** Git never applies a ceiling to the directory it names, and the checkout root holds `.git`, so `cd <checkout>` still finds the repository; no ceiling affects `git -C`.

**Create the run root outside the checkout.** Discovery from a cell's ancestors stops, but `git -C <checkout>` still reads the repository through the read-only root bind, and every run, record and tool path that names `.proving-ground/runs` changes.

**Deny the whole checkout to cells.** It also stops the `read` tool and the shell from reading harness source files, which a cell still can, but it changes what every cell tool and child process can load from the checkout and was not run against a real cell; the request names only Git.

**`GIT_CONFIG_GLOBAL=/dev/null` with `GIT_AUTHOR_*` and `GIT_COMMITTER_*` variables.** Environment identity outranks a repository's own `user.*` settings; a file at global scope keeps Git's precedence, so a task's own configuration still wins.

## Consequences

A cell's `read-barrier/scope` census lists the harness Git directory among its denied directories. Every child of a bench driver process, the route's CLI included, reads `cell.gitconfig` instead of the operator's global configuration and no system configuration. In a worktree checkout Git names that worktree's private Git directory in its "not a git repository" message. Harness files outside the Git directory stay readable from a cell. Out-of-process implementers and non-bash shells keep their own environment and sandbox.

## Verification

`examples/headless-agent/tests/fixtures/proving-ground-bench/git-boundary.spec.ts` runs `git rev-parse --show-toplevel` from the cell, from `cd ../..` and from the checkout root, and `git -C <checkout> log`, through the bwrap-confined bash executor under an implementer session's policy, and expects "not a git repository" with empty output; without the protected root the last three exit 0. It commits in a repository the cell initialised while the ambient `GIT_CONFIG_GLOBAL` names a configuration that signs through a missing program, and expects the cell identity; without the replacement the commit fails. It also checks the protected root's registration and withdrawal, the environment's restoration, the missing-file refusal, and `repositoryGitDirectory` on directory, worktree and missing layouts.
