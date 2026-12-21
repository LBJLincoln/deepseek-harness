# Agent Note: Bench cells reach neither the harness repository nor the operator's Git configuration

Status: implemented

[English](2026-12-21-cell-git-repository-barrier.md) | 中文

## Problem

[单元 git 边界请求](../../../../data/enterprise/requests/2026-12-21-cell-git-boundary.md)要求 Proving Ground 单元（cell）中的 `git` 命令不能触及 harness 仓库。bench 的 `git-boundary.ts` 只有在命令的工作目录停留在 runs 根目录之下时才满足这一要求：它把 `<checkout>/.proving-ground/runs` 放进 `GIT_CEILING_DIRECTORIES`，而 Git 只对严格位于上限目录之下的目录应用该上限。单元执行 `cd ../..` 后就站在 runs 根目录本身上，在那里 `git rev-parse --show-toplevel` 打印检出根目录并以 0 退出；`cd <checkout>` 同样如此，而 `git -C <checkout> log` 在任何位置都能读取 harness 历史，因为受限 shell 对 `/` 的只读绑定拒绝的是写入，而不是读取。`read-barrier-checkout.ts` 现在对单元拒绝普通检出（包括 `.git`）；worktree 检出的 `.git` 是一个文件，指向检出之外的 Git 目录，而该拒绝覆盖不到那里。

单元中的 Git 还会读取操作者的全局配置。在夜间容器中，该配置写有操作者的身份，并通过 `/tmp` 下的一个程序为每次提交签名，而 `workspace-write` 沙箱用一个空的 tmpfs 替换 `/tmp`，因此在任务自行初始化的仓库中执行 `git commit` 会以 `fatal: cannot exec '/tmp/code-sign'` 失败。

## Decision

`git-boundary.ts` 注入 `readBarrier` 并施加三项效果。它用 `ctx.readBarrier.protect()` 登记 harness 仓库的 Git 目录：当 `<checkout>/.git` 是目录时就是它；对于 worktree 检出，则是其 `.git` 文件经由私有目录的 `commondir` 指向的公共目录。此后每个 implementer 会话的沙箱 shell 都把该目录看作空的 tmpfs，文件工具也拒绝其中的路径，因此无论 bench 从哪种检出布局运行，在单元、runs 根目录还是检出根目录，或者通过 `git -C <checkout>`，Git 都报告“not a git repository”。它保留 `GIT_CEILING_DIRECTORIES` 中的 runs 根目录，供不在沙箱中运行的 Git 使用。它把 `GIT_CONFIG_GLOBAL` 设为空设备并设置 `GIT_CONFIG_NOSYSTEM=1`，并根据必填的 `identity` 配置设置 `GIT_AUTHOR_NAME`、`GIT_AUTHOR_EMAIL`、`GIT_COMMITTER_NAME` 和 `GIT_COMMITTER_EMAIL`；bench 的 `cordis.yml` 把它设为一个中性名称和一个 `.invalid` 地址，因此执行 `git init` 的任务以该身份提交。释放插件会撤回受保护根目录并恢复每个变量。`read-barrier-checkout.ts` 从 `git-boundary.ts` 的 `harnessCheckout()` 取得检出目录。

## Alternatives considered

**只依赖对检出的拒绝。** 它能隐藏普通检出的 `.git`，但 worktree 检出的仓库位于检出之外的公共目录中，`git -C <主检出>` 或 `git --git-dir=<公共目录>` 仍能读取它。

**把上限目录移到检出根目录或其父目录。** Git 从不对它所指定的目录本身应用上限，而检出根目录中有 `.git`，所以 `cd <checkout>` 仍能找到仓库；任何上限都不影响 `git -C`。

**在检出之外创建 run 根目录。** 从单元祖先目录出发的仓库查找会停止，但 `git -C <checkout>` 仍可经由只读根绑定读取仓库，而且所有写有 `.proving-ground/runs` 的运行、记录和工具路径都要改变。

**在 `GIT_CONFIG_GLOBAL` 中指定 bench 自有的配置文件。** 全局作用域的文件可以让任务自己仓库中的 `user.*` 设置优先于 bench 身份，但对检出的拒绝使检出中的每个文件对单元沙箱都不可见，因此单元中的 Git 读不到任何文件，提交时没有身份。

## Consequences

单元的 `read-barrier/scope` 普查在被拒绝目录中列出 harness 的 Git 目录。bench 驱动进程的每个子进程（包括路由的 CLI）既不读取操作者的全局配置也不读取系统配置，并以所配置的身份提交；该身份优先于任务写入自己仓库的 `user.*` 设置。在 worktree 检出中，Git 在“not a git repository”消息里指名该 worktree 的私有 Git 目录。进程外 implementer 和非 bash shell 保留各自的环境和沙箱。

## Verification

`examples/headless-agent/tests/fixtures/proving-ground-bench/git-boundary.spec.ts` 在 implementer 会话策略下，通过 bwrap 受限的 bash 执行器，从单元、从 `cd ../..` 之后和从检出根目录运行 `git rev-parse --show-toplevel`，并运行 `git -C <checkout> log`，期望得到“not a git repository”且输出为空；没有受保护根目录时，后三者以 0 退出。它在环境中的 `GIT_CONFIG_GLOBAL` 指向一个通过缺失程序签名的配置时，在单元自行初始化的仓库中提交，并期望得到所配置的身份；不使用空设备时提交失败。它还检查受保护根目录的登记与撤回、环境的恢复、对缺少身份的配置的拒绝，以及 `repositoryGitDirectory` 在目录、worktree 和缺失三种布局上的结果。
