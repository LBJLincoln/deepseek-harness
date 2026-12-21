# Agent Note: The subprocess scrub drops git's environment configuration as one set

Status: implemented

English | [中文](2026-12-21-git-config-env-scrub.zh.md)

## Problem

`scrubbedParentEnv()` drops every ambient name that `SENSITIVE_ENV_PATTERN` matches. Git reads configuration from the environment as `GIT_CONFIG_COUNT` plus `GIT_CONFIG_KEY_<n>`/`GIT_CONFIG_VALUE_<n>` pairs, and the pattern `/KEY|PASSWORD|SECRET|TOKEN/i` matched every `GIT_CONFIG_KEY_<n>` but neither the count nor the values. On a host whose environment sets that triple, such as the cloud container the nightly Proving Ground routine runs in, which sets three pairs, every git command in a harness child that parses configuration failed with `error: missing config key GIT_CONFIG_KEY_0` and `fatal: unable to parse command-line config`, exit 128. In a bench cell `git init` failed, so the [cell git boundary request](../../../../data/enterprise/requests/2026-12-21-cell-git-boundary.md)'s clause that a cell which initialises its own repository is named by `git rev-parse --show-toplevel` did not hold there, and the bench's `git-boundary.spec.ts` case for it failed in that container while passing in CI, whose environment sets no such names. The forwarded values also reached every child, and a value can carry a credential, for example an `http.extraHeader` authorization.

## Decision

`SENSITIVE_ENV_PATTERN` also matches `GIT_CONFIG_COUNT` and `GIT_CONFIG_VALUE_<n>`, anchored and case-insensitive, so together with the `KEY` alternative the scrub drops git's environment configuration as one set. Every consumer of the pattern applies it: `scrubbedParentEnv()` for the local ordinary and terminal spawns and for the SDK-managed transports built on it, and the E2B environment scrub. Other `GIT_*` names, such as `GIT_CEILING_DIRECTORIES`, `GIT_CONFIG_NOSYSTEM` and `GIT_CONFIG_PARAMETERS`, are forwarded unchanged. A caller that wants git configuration in a child supplies all three names through the spec's explicit `env`, which merges after the scrub.

## Alternatives considered

**Forward the whole set.** Exempting `GIT_CONFIG_KEY_<n>` from the `KEY` match keeps git's configuration consistent, but it forwards the values implicitly, which the scrub exists to prevent for names that can carry credentials.

**Drop only `GIT_CONFIG_COUNT`.** Git ignores pairs without a count, so this stops the failure, but the values still reach children, where a model can print them with `env`.

**Unset the triple in the bench's git-boundary plugin.** It fixes bench cells only; the bash tool of every other session, MCP servers and subagent processes spawn through the same scrub and fail the same way.

## Consequences

Git in a harness child reads its configuration files only, never configuration the parent received through the environment. In the nightly container the parent's credential-prompt setting and its two GitHub URL rewrites no longer reach children; a child that needs them receives them through explicit `env`. Git in a bench cell now runs, so a task that initialises its own repository gets the cell as its top level, while the [git-boundary plugin](../../../../examples/headless-agent/tests/fixtures/proving-ground-bench/git-boundary.ts)'s ceiling still stops discovery at the runs root.

## Verification

`packages/subprocess/subprocess/tests/service.spec.ts` sets two pairs, the count and `GIT_CONFIG_NOSYSTEM`, and asserts the five configuration names are dropped while `GIT_CONFIG_NOSYSTEM` is kept. `examples/headless-agent/tests/fixtures/proving-ground-bench/git-boundary.spec.ts` sets one pair and asserts that `git init && git rev-parse --show-toplevel` in a cell under the runs root exits 0 with empty stderr and prints the cell. With the previous pattern and the host's own `GIT_CONFIG_*` names unset, both cases fail, the second with `error: missing config key GIT_CONFIG_KEY_0`, so CI exercises the failure without the container's environment.
