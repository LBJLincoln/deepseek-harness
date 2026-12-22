# Agent Note: 被停止的一次性运行看起来不像已完成的运行

Status: implemented

[English](2026-12-22-one-shot-stop-is-not-success.md) | 中文

## Problem

12 月 22 日，一轮构建把完整任务书作为位置参数交给一次性程序运行。任务书提到了 `serve.mjs`，而 agent（智能体）用 `pkill -f serve.mjs` 清理自己的测试服务器。harness 的命令行里有同样的文本，因此 harness 也收到了 SIGTERM。它在 4.8 分钟后结束，退出码为 0，答案为空。没有人得到通知，80 分钟的工作就此丢失。

两个缺陷碰到了一起。位置参数是给出任务的唯一方式，因此任务文本总是处在按名称查找进程时会查看的位置。而被停止的运行看起来像是成功：启动器收到 SIGTERM 时以 0 退出，因为它无从知道应用是否认为工作已完成；与此同时，运行的轮次虽已被 dispose（资源释放）取消，却继续走到通常的结尾，打印一个空行作为答案，并向不再理会它的启动器请求以 1 退出。

## Decision

**任务可以不出现在命令行上。** [`dsh-headless`](../../../../packages/bundle/headless/README.md#the-task) 从位置参数或 `--task-file <path>` 取得任务，其中 `-` 表示标准输入。一次调用必须恰好给出一个任务。文本原样到达 agent；只有判断文本是否为空时才会去除首尾空白。帮助文本和 README 写明了使用该 flag 的两个理由：任务很长，以及 agent 的命令可能按名称查找进程。

**一次运行只报告一个结尾。** [runner](../../../../packages/bundle/headless/README.md#a-stopped-run) 会记录自己把结果交给启动器的时刻。如果在此之前被 dispose，它就向 stderr 写入一行，并请求以 1 退出。被停止的运行此后仍会得到的内容一律丢弃：空的或未完成的答案，或者由 dispose 本身引起的失败。这一行会说明 agent 是否已收到任务，并且只有在 `ctx.sessions.flush` 确认日志之后才会写出会话，因为读者会去查找那份日志。

**应用的退出码取代启动器的 0。** runner 与每个应用一样，通过 `ctx.appExit` 发出请求。在信号触发的 dispose 期间，`createProcessShutdown` 会用该请求中的失败退出码取代 0，而不改动 SIGINT 的 130。什么都不请求的 surface 收到 SIGTERM 时以 0 退出。第二个信号会立即强制退出，而第二个 SIGTERM 会保留已经记录的失败退出码，包括自行失败、仍在 dispose 的运行所请求的退出码。

runner 在几毫秒内、在事件循环的同一轮中得知停止，因此无论是第二个信号，还是启动或停止缓慢的插件，都不会抢先结束进程。它所在的行注入 `headlessStartup`，该服务的提供方注入 `cmdlineArgs`，而 dispose 会立即撤回这个由启动器提供的值。

## Alternatives considered

**由 runner 记录 `process.exitCode`。** Node 在那里保存退出码，启动器可以在信号之后读取它。但它是整个进程的状态，由任意插件和任意嵌入宿主共享。`ctx.appExit` 已经是应用说明退出码的唯一位置。

**向启动器声明一次性应用。** 启动器曾按 runner 行的 id 选择 143，而这项知识[已被移除](../architecture/2026-08-11-cmdline-seam-trim.md)。组合包 manifest（元数据清单）中的标记只能说明运行可能未完成，而不能说明这一次是否未完成：在已完成的运行 dispose 期间到达的 SIGTERM 会被报告为失败。

**在 runner 中注册信号处理器。** 它会与启动器的处理器竞争退出码，并且会漏掉所有不由信号引起的 dispose。

**以 143 退出。** 重新加载的服务或启动失败的插件同样会 dispose runner，而 runner 无法把它们与信号区分开。1 本来就表示运行没有完成的结果。

**通过 `process.title` 覆盖命令行。** 在 Linux 上，这会替换 `pkill -f` 所比较的文本。但它只保护 `dsh` 进程本身，保护不了排在它前面、带有相同文本的 `pnpm`、`timeout` 或 shell，而且运维人员将无法区分两次运行。

**以非阻塞方式读取标准输入。** Commander 同步运行 action，`parseCmdline` [依赖这一点](../simplification/2026-08-11-cmdline-program-action.md)；异步读取会为每个应用改变这个辅助函数。文件、重定向和会结束的管道都能立即读完。

## Consequences

监督进程用 SIGTERM 停止尚未完成的一次性运行时，看到的是退出码 1 和一行说明，而原先是退出码 0 和沉默；把这种停止算作正常的脚本需要对此作出调整。Web 与终端 surface 的退出行为不变。位置参数仍是简短形式，因此任务很长的调用方必须自行选择 `--task-file`；在本仓库中，只有测试会启动该程序，且使用简短的固定任务。每次运行会在提交任务后立即多执行一次会话 flush。

还有两处缺口。`--task-file -` 等待标准输入结束期间，Node 不运行任何信号处理器。另外，在启动器安装处理器之后、加载完应用插件之前（约 50 ms）到达的 SIGTERM，会以 0 退出且没有说明；此时什么都还没有开始。

## Verification

- `packages/bundle/headless/tests/startup.spec.ts` 固定了来自文件和标准输入的文本保持原样，以及每种用法错误各输出一行。
- `packages/bundle/headless/tests/headless.spec.ts` 固定了运行在 agent 收到任务之前和之后被 dispose 时的报告（分别有无持久存储），以及此后得到的答案会被丢弃。
- `apps/cli/tests/process-shutdown.spec.ts` 固定了进程以哪个退出码结束：dispose 之后、到达 5 秒上限时，以及收到第二个信号时。
- `apps/cli/tests/headless-stop.e2e.ts` 启动真实程序，从标准输入给出任务，并使用从不作答的模型替身；它发送 SIGTERM，并要求退出码为 1、stdout 为空、只有那一行说明，且磁盘上存在所指明的会话。
- headless 快照 `stop.stderr.expected.txt` 固定了组装后的程序在任务来自文件时输出的那一行，该场景还会把会话日志中的文本与该文件比较。
- 在构建后程序的启动过程中每隔 5 至 20 ms 发送一次 SIGTERM，只发现了上述缺口，没有其他缺口。
