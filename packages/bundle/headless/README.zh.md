# `@deepseek-ai/dsh-headless`

[English](README.md) | 中文

dsh 一次性任务组合包。[`cordis.patch.yml`](cordis.patch.yml) 直接叠加在 [`dsh-base`](../base/README.md) 之上：提供编码 persona 和工具模式、禁用 HMR（热模块替换）、将 Code Mode 的 worker 作为核心执行能力挂载，并插入本包的 `headless-runner` 插件（配置为 `{task}`，从注入的 `headlessStartup` 提供方解析）。它不挂载任何 Host、HTTP server、Web runtime 或浏览器插件。

Loader 结算后，runner 读取共享的 [`ctx.agentDefaultModel`](../../core/agent-default-model/README.md)，通过 `ctx.agents` 创建一个全新的持久化 Agent（智能体），将任务作为普通用户消息提交，并等待完全停稳。它对 Session 执行 flush 后再汇总自身持有的持久化事件区间，将最后一条非空 assistant 文本写入 stdout，再经启动器提供的 `ctx.appExit` 宿主钩子（[`dsh-cmdline`](../../boot/cmdline/README.md)）请求退出（最终 `turn/end` 完成 → 0，否则为 1）。最终结束原因为 `error` 时，还会将 code 与 message 写入 stderr。运行中任一会话出现 [`request/model-switch`](../../../docs/subsystems/session.md#the-model-change-event-requestmodel-switch) 时，会当即向 stderr 写入一行，写明拒绝的模型、此后作答的模型以及提供方给出的原因，因为 stdout 上的答案不说明它出自哪个模型。其他成功运行的 stderr 保持为空。进程不会打开监听端口。

## 任务

这个应用持有自己的命令行。普通 `headless-startup` 提供方（[`src/startup.ts`](src/startup.ts)）注入 `ctx.cmdlineArgs`（[`dsh-cmdline`](../../boot/cmdline/README.md)），从下列位置之一取得任务、打印应用自己的 `--help`，并提供 `headlessStartup`；runner 注入该服务，再从惰性配置中读取任务。

| 调用 | 任务是 |
|---|---|
| `dsh --profile headless "task"` | 位置参数；多个单词以空格连接 |
| `dsh --profile headless --task-file <path>` | 该文件的内容，原样使用 |
| `dsh --profile headless --task-file -` | 读到结束的标准输入，原样使用 |

没有任务、两处都给出任务、文件无法读取，以及文本为空或只有空白，都是用法错误：在 runner 激活之前向 stderr 写入一行，并以 1 退出。

任务很长时，以及 agent 的命令可能按名称查找进程时，请使用 `--task-file`。位置参数形式的任务是 `dsh` 进程命令行的一部分，而机器上的每个进程都可以搜索它：本来针对测试服务器的 `pkill -f serve.mjs`，在任务提到 `serve.mjs` 时也会停止 harness。操作系统还限制单个参数的长度（常见 Linux 系统上略低于 128 KiB）。

## 被停止的运行

在交出结果之前就被 dispose（资源释放）的运行（例如因为信号）会让 stdout 保持为空，向 stderr 写入一行，并请求以 1 退出。启动器会为 SIGTERM 保留这个退出码，否则 SIGTERM 以 0 退出；SIGINT 在两种情况下都报告 130。

| stderr 上的一行 | 时机 |
|---|---|
| `dsh: stopped before the task was started` | agent 尚未收到任务。 |
| `dsh: stopped before the task was finished; the session is kept as <session id>` | agent 已收到任务。在存储尚未确认会话日志时，以及在没有持久存储的组合中，这一行在分号之前结束。 |

该 id 是会话日志在 `$DSH_HOME/sessions` 之下所在目录的名称（[布局](../../session/session-persistence-jsonl/README.md#on-disk-layout)）。

## 模型体验

无影响，因为 runner 把任务作为普通用户消息提交；提示词与工具由 base 和 headless 组合包中的相应条目提供。

#### KV Cache 影响

无；runner 不向请求前缀添加任何内容。

## 已知限制与暂缓事项

- **只提交一个任务**：runner 没有用于交互式后续输入的 surface；它会等待 Agent 在返回 idle 前完成的所有工作，并打印该区间内最后一条非空 assistant 消息。
- **`ctx.appExit` 由启动器持有**：在 `dsh` 启动器之外启动 headless profile 会在激活时明确报错，直到宿主提供该退出请求。
- **`--task-file -` 会先把标准输入读到结束，再做其他任何事**：其间到达的信号要到那时才会生效，因此请提供文件或会结束的管道。
- **最初片刻的停止没有说明**：在启动器加载完这个应用的插件之前，还没有能够报告停止的 runner：此时的 SIGTERM 会以 0 退出且不写入任何内容，而此时什么都还没有开始。
