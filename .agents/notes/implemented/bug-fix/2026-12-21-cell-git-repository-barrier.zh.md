# Agent Note: Bench cells reach neither the harness repository nor the operator's Git configuration

Status: implemented

[English](2026-12-21-cell-git-repository-barrier.md) | 中文

## Problem

[单元 git 边界请求](../../../../data/enterprise/requests/2026-12-21-cell-git-boundary.md)要求 Proving Ground 单元（cell）中的 `git` 命令不能触及 harness 仓库。bench 的 `git-boundary.ts` 只有在命令的工作目录停留在 runs 根目录之下时才满足这一要求：它把 `<checkout>/.proving-ground/runs` 放进 `GIT_CEILING_DIRECTORIES`，而 Git 只对严格位于上限目录之下的目录应用该上限。单元执行 `cd ../..` 后就站在 runs 根目录本身上，在那里 `git rev-parse --show-toplevel` 打印检出根目录并以 0 退出；`cd <checkout>` 同样如此，而 `git -C <checkout> log` 在任何位置都能读取 harness 历史，因为受限 shell 对 `/` 的只读绑定拒绝的是写入，而不是读取。

单元中的 Git 还会读取操作者的全局配置。在夜间容器中，该配置写有操作者的身份，并通过 `/tmp` 下的一个程序为每次提交签名，而 `workspace-write` 沙箱用一个空的 tmpfs 替换 `/tmp`，因此在任务自行初始化的仓库中执行 `git commit` 会以 `fatal: cannot exec '/tmp/code-sign'` 失败。

## Decision

`git-boundary.ts` 注入 `readBarrier` 并施加三项效果。它用 `ctx.readBarrier.protect()` 登记 harness 仓库的 Git 目录：当 `<checkout>/.git` 是目录时就是它；对于 worktree 检出，则是其 `.git` 文件经由私有目录的 `commondir` 指向的公共目录。此后每个 implementer 会话的沙箱 shell 都把该目录看作空的 tmpfs，文件工具也拒绝其中的路径，因此无论在单元、runs 根目录还是检出根目录，或者通过 `git -C <checkout>`，Git 都报告“not a git repository”。它保留 `GIT_CEILING_DIRECTORIES` 中的 runs 根目录，供不在沙箱中运行的 Git 使用。它把 `GIT_CONFIG_GLOBAL` 设为所配置的文件，并设置 `GIT_CONFIG_NOSYSTEM=1`；bench 的 `cordis.yml` 指定 [`cell.gitconfig`](../../../../examples/headless-agent/tests/fixtures/proving-ground-bench/cell.gitconfig)，其中只有中性的 `user.name` 和 `user.email`，因此执行 `git init` 的任务以该身份提交。配置文件缺失时插件在加载时失败。释放插件会撤回受保护根目录并恢复每个变量。

## Alternatives considered

**把上限目录移到检出根目录或其父目录。** Git 从不对它所指定的目录本身应用上限，而检出根目录中有 `.git`，所以 `cd <checkout>` 仍能找到仓库；任何上限都不影响 `git -C`。

**在检出之外创建 run 根目录。** 从单元祖先目录出发的仓库查找会停止，但 `git -C <checkout>` 仍可经由只读根绑定读取仓库，而且所有写有 `.proving-ground/runs` 的运行、记录和工具路径都要改变。

**对单元拒绝整个检出。** 这还会阻止 `read` 工具和 shell 读取 harness 源文件（单元目前仍可读取），但它改变了每个单元工具和子进程能从检出中加载的内容，且未在真实单元上运行过；请求只点名了 Git。

**`GIT_CONFIG_GLOBAL=/dev/null` 加上 `GIT_AUTHOR_*` 和 `GIT_COMMITTER_*` 变量。** 环境变量中的身份优先于仓库自身的 `user.*` 设置；放在全局作用域的文件保持 Git 的优先级，因此任务自己的配置仍然生效。

## Consequences

单元的 `read-barrier/scope` 普查在被拒绝目录中列出 harness 的 Git 目录。bench 驱动进程的每个子进程（包括路由的 CLI）读取 `cell.gitconfig` 而不是操作者的全局配置，也不读取系统配置。在 worktree 检出中，Git 在“not a git repository”消息里指名该 worktree 的私有 Git 目录。Git 目录之外的 harness 文件在单元中仍然可读。进程外 implementer 和非 bash shell 保留各自的环境和沙箱。

## Verification

`examples/headless-agent/tests/fixtures/proving-ground-bench/git-boundary.spec.ts` 在 implementer 会话策略下，通过 bwrap 受限的 bash 执行器，从单元、从 `cd ../..` 之后和从检出根目录运行 `git rev-parse --show-toplevel`，并运行 `git -C <checkout> log`，期望得到“not a git repository”且输出为空；没有受保护根目录时，后三者以 0 退出。它在环境中的 `GIT_CONFIG_GLOBAL` 指向一个通过缺失程序签名的配置时，在单元自行初始化的仓库中提交，并期望得到单元身份；没有替换时提交失败。它还检查受保护根目录的登记与撤回、环境的恢复、缺失文件的拒绝，以及 `repositoryGitDirectory` 在目录、worktree 和缺失三种布局上的结果。
