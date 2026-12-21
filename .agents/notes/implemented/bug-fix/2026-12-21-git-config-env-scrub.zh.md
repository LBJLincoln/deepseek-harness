# Agent Note: 子进程环境清除把 git 的环境配置作为一个整体丢弃

Status: implemented

[English](2026-12-21-git-config-env-scrub.md) | 中文

## Problem

`scrubbedParentEnv()` 会丢弃环境中所有被 `SENSITIVE_ENV_PATTERN` 匹配的名称。git 从环境读取配置的形式是 `GIT_CONFIG_COUNT` 加上若干 `GIT_CONFIG_KEY_<n>`／`GIT_CONFIG_VALUE_<n>` 配对，而模式 `/KEY|PASSWORD|SECRET|TOKEN/i` 匹配每个 `GIT_CONFIG_KEY_<n>`，却既不匹配计数也不匹配值。在环境设置了这组变量的宿主上（例如夜间 Proving Ground routine 运行所在的云容器，它设置了三个配对），harness 子进程中每条需要解析配置的 git 命令都会以 `error: missing config key GIT_CONFIG_KEY_0` 和 `fatal: unable to parse command-line config` 失败，退出码 128。在 bench 单元（cell）中 `git init` 失败，因此[单元 git 边界请求](../../../../data/enterprise/requests/2026-12-21-cell-git-boundary.md)中“自行初始化仓库的单元会被 `git rev-parse --show-toplevel` 指名”这一条款在那里不成立；bench 的 `git-boundary.spec.ts` 中对应的用例在该容器中失败，而在环境不设置此类名称的 CI 中通过。被转发的值也会到达每个子进程，而值可能携带凭据，例如 `http.extraHeader` 授权头。

## Decision

`SENSITIVE_ENV_PATTERN` 还会匹配 `GIT_CONFIG_COUNT` 和 `GIT_CONFIG_VALUE_<n>`（锚定且不区分大小写），因此与 `KEY` 分支一起，清除会把 git 的环境配置作为一个整体丢弃。该模式的每个消费方都应用它：本地普通 spawn 与终端 spawn 以及建立在其上的 SDK 管理传输所用的 `scrubbedParentEnv()`，以及 E2B 环境清除。其他 `GIT_*` 名称（例如 `GIT_CEILING_DIRECTORIES`、`GIT_CONFIG_NOSYSTEM` 和 `GIT_CONFIG_PARAMETERS`）原样转发。需要在子进程中使用 git 配置的调用方，通过 spec 的显式 `env` 提供全部三类名称，显式 `env` 在清除之后合并。

## Alternatives considered

**转发整个集合。** 让 `GIT_CONFIG_KEY_<n>` 不再被 `KEY` 匹配可以保持 git 配置一致，但会隐式转发这些值，而清除正是为了阻止隐式转发可能携带凭据的名称。

**只丢弃 `GIT_CONFIG_COUNT`。** 没有计数时 git 会忽略这些配对，因此这样可以消除失败，但值仍会到达子进程，模型可以用 `env` 把它们打印出来。

**在 bench 的 git-boundary 插件中取消设置这组变量。** 这只修复 bench 单元；其他每个会话的 bash 工具、MCP 服务器和子 agent 进程都经由同一清除 spawn，并以同样方式失败。

## Consequences

harness 子进程中的 git 只读取自己的配置文件，从不读取父进程经由环境获得的配置。在夜间容器中，父进程的凭据提示设置和两条 GitHub URL 改写不再到达子进程；需要它们的子进程通过显式 `env` 获得。bench 单元中的 git 现在可以运行，因此自行初始化仓库的任务会得到该单元作为顶层目录，而 [git-boundary 插件](../../../../examples/headless-agent/tests/fixtures/proving-ground-bench/git-boundary.ts)的上限目录仍然让仓库查找停在 runs 根目录。

## Verification

`packages/subprocess/subprocess/tests/service.spec.ts` 设置两个配对、计数和 `GIT_CONFIG_NOSYSTEM`，断言五个配置名称被丢弃而 `GIT_CONFIG_NOSYSTEM` 被保留。`examples/headless-agent/tests/fixtures/proving-ground-bench/git-boundary.spec.ts` 设置一个配对，断言在 runs 根目录下的单元中 `git init && git rev-parse --show-toplevel` 以 0 退出、stderr 为空并打印该单元。在使用原先的模式并取消设置宿主自身的 `GIT_CONFIG_*` 名称时，两个用例都会失败，第二个报 `error: missing config key GIT_CONFIG_KEY_0`，因此 CI 无需该容器的环境也能复现这一失败。
