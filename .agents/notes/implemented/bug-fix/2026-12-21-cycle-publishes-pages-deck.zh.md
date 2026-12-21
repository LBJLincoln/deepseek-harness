# Agent Note: 每个企业周期都发布 Pages 指挥台，导出写明自己的输入

Status: implemented

[English](2026-12-21-cycle-publishes-pages-deck.md) | 中文

## Problem

托管在 <https://lbjlincoln.github.io/deepseek-harness/> 的 Command Deck 是 `gh-pages` 上的静态导出。它唯一的自动发布者是 [`deck-pages.yml`](../../../../.github/workflows/deck-pages.yml)，而自 2026-10-07 起 GitHub 没有为仓库启动过任何工作流运行，所以站点在 82 天里一直停留在 2026-09-30 的导出。[`publish-pages.ts`](../../../../apps/command-deck/scripts/publish-pages.ts)（`pnpm --dir apps/command-deck run pages:publish`）使得从检出发布成为可能，但没有任何东西运行它：2026-12-21 分支上已是 15:53 UTC 的花名册，站点却在 `LIVE` 徽标旁提供 13:47 的那份。该脚本也无法判断站点已是最新：Next 每次构建都随机生成一个构建 ID 并写进每个页面，因此两次相同源码的构建从不产生相同的树，每次运行都会向 `gh-pages` 推送一个新提交并触发一次新的 Pages 部署，按计划运行它就会让该分支不断变动。

## Decision

[企业周期](../../../../data/enterprise/README.md#the-cycle)以步骤 `pages` 结束：推送成功之后，它在周期的重型锁下运行 `pnpm --dir apps/command-deck run pages:publish`，使站点带上每个周期推送的花名册、报告与简报。推送失败会跳过该步骤，使站点绝不显示分支上没有的数据；`ENTERPRISE_PAGES=0` 为不应发布的检出关闭它。运营采集器与指挥台把 `pages` 视为周期的最后一步，位于发货工位。

导出的构建 ID 是其输入的摘要：工作区中 `apps/command-deck`（应用其忽略规则）与 `pnpm-lock.yaml` 的 git 树，加上基础路径与 feed。`next.config.mjs` 从脚本设置的 `DECK_BUILD_ID` 读取它；它采用十进制，因为 Next 拒绝包含 `ad` 的构建 ID，广告拦截器会匹配这个字符串。`gh-pages` 提交在 `Deck-Build` trailer 中写明它。构建之前，脚本读取分支头的 trailer；若分支头写明的 ID 与检出当前输入的 ID 相同，它已经持有这些输入的导出，于是既不构建也不推送。被远端中断的推送在分支头仍是该提交的父提交时，于 2、4、8、16 秒后重试；分支头移到任何其他提交即是并发的发布，脚本会失败而不会覆盖它。`gh-pages` 推送跳过检出的 pre-push 钩子：该钩子要花约一分钟对检出的源码做类型检查，而这个提交只携带它们的构建产物。

## Alternatives considered

**请所有者允许 GitHub Actions。** 这会恢复 `deck-pages.yml`，但这是任何代理都无法更改的仓库设置，在有人更改之前站点一直过时。Actions 恢复后工作流照常工作：它以一个提交替换该分支，周期的下一次发布是对该提交的快进，而 `ENTERPRISE_PAGES=0` 可以结束重复发布。

**比较构建出的文件而不是输入。** 固定构建 ID 后，同一检出中相同输入的两次构建逐字节相同，但比较仍需先构建，每小时占用四核约一分钟，而且依赖每个 chunk 哈希在不同检出间可复现，这一点没有任何保证。比较输入在构建之前就能给出答案，而且偏于保守：改动构建不读取的文件（例如测试）只多花一次重建。

**由运营循环把已提交的花名册推送到中继。** 这样实时页头会在五分钟内跟上分支的花名册，但“企业”与“24 小时”标签页以及简报读取的是烘焙在导出中的 fixture，站点仍然需要重建。

**在运营循环中运行发布。** 该循环每 15 秒运行一次；一分钟长的构建会拖住它本应保持新鲜的实时快照，而且循环的 shell 只读取一次，改动要等操作者启动的那个进程重启后才生效。

## Consequences

站点在每个周期推送之后只落后一次构建，而不是落后到操作者发布为止；页头仍标明花名册的时间，它与最新的周期同龄。每个改变指挥台输入的周期都会给 `gh-pages` 增加一个提交和一次 Pages 部署；什么都没改变的周期两者都不增加。周期现在会推送第二个 ref，那里的失败是一个失败的周期步骤，其下一步行动出现在关注队列中。在此决定之前发布的导出没有 trailer，因此此后的第一个周期会重建并发布一次。

## Verification

`apps/command-deck/tests/publish-pages.spec.ts` 针对本地裸远端发布：提交写明导出的构建 ID；`headWithBuild` 指出 ID 相同的分支头而不指出其他；输入的 ID 随指挥台文件（含未提交的）、锁文件、基础路径和 feed 变化，但不随导出变化；被拒绝一次的推送在第二次尝试时成功；持续拒绝的远端在最后一次重试后失败；被另一次发布移动的分支头绝不会被覆盖；检出中失败的 pre-push 钩子不会阻止推送。`scripts/enterprise-ops.spec.ts` 与 `apps/command-deck/tests/ops.spec.ts` 把 `pages` 放在 `push` 之后、位于发货工位。
