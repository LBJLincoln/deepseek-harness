# @deepseek-ai/dsh-llm-claude-code

[English](README.md) | 中文

用运维方已完成认证的 Claude Code 安装来提供 harness 的 LLM 缝（seam），于是没有 API key 的主机同样可以让每一种 harness 角色——implementer agent、validator、judge、program department、workflow worker、进程内 subagent——跑在该订阅上。

该路由上每一次 `generate()` 都是通过官方 Agent SDK 向该安装发起的一次查询（query）。harness 的 system prompt 成为查询的 system prompt，会话连同其中位置不变的图片成为查询的 prompt，harness 工具则成为查询挂载的进程内 MCP 服务器的原生工具——于是模型用它受训所用的工具机制来规划。回复中的文本与工具调用成为缝的 `StreamChunk` 协议。产品自身不执行任何工具、也不读取工作区，因此每一次工具调用都回到 harness 的 agent loop，在 harness 自己的工具、会话日志、读取屏障（read barrier）、预算策略与审批下执行。

默认情况下，一个 harness 会话的各个步骤共用一个产品会话：每一步只用最新一轮把它 resume，于是安装从自己的 prompt 缓存中读取会话前缀，而不是重新收到它。循环仍归 harness 所有——一次 `generate()` 仍是一次模型响应，每一次工具调用仍由 harness 执行。

包根导出 Cordis 插件契约、`ClaudeCodeAdapter` 以及二者使用的请求/响应辅助函数；SDK 是本包的运行时依赖，而不是缝的依赖；缩放图片的 `sharp` 也是如此。

## 配置

```yaml
- id: llm-claude-code
  name: '@deepseek-ai/dsh-llm-claude-code'
  config:
    provider: claude-code    # required; the route registered on ctx.llm
    displayName: Claude Code # optional; the route name when omitted
    models:                  # required; a request naming any other model fails with UNKNOWN_MODEL
      - id: default          # the id harness requests select
        name: Claude Code default
        contextWindow: 1000000 # optional; counts until the installation reports one with an answer
      # productModel names what the installation is asked to run; omit it and
      # the installation runs whatever it is configured to run.
      - id: fast
        productModel: <a model id this installation accepts>
    env:                     # optional; explicit entries over the scrubbed parent environment
      CLAUDE_AGENT_SDK_CLIENT_APP: deepseek-harness/1
    effort: high             # optional; low | medium | high | xhigh | max
    thinking:                # optional; adaptive | enabled (with budgetTokens) | disabled
      type: adaptive
    queryTimeoutMs: 300000   # optional; maximum idle interval between messages of one query
    disposeGraceMs: 3000     # optional; CLI process-tree termination grace
    sessionContinuity: per-session  # optional; per-session | per-query
    resumableSessionLimit: 64       # optional; product sessions kept resumable at once
    retryPolicy:             # optional; omission uses bounded normal defaults
      mode: normal
```

`provider` 必填且没有默认值：路由名是组合对“该安装在哪个缝键上作答”的声明，两个并列配置的安装必须能够各自命名。

`models` 同样必填且没有默认值。harness 无法向安装查询其订阅所授权的模型，因此目录属于运维方配置。`ctx.llm.listModels(provider)` 返回这些条目，`ctx.llm.resolveModelInfo(provider, id)` 返回带[上下文窗口](#the-context-window-of-a-model)的精确条目；与目录仅供参考的带密钥适配器不同，请求指定未登记的模型会在任何查询开始之前以 `LlmError('UNKNOWN_MODEL')` 失败。每个条目都声明 `inputModalities: ['text', 'image']`，因此 [`read_image`](../../fs/tool-fs/README.md) 与附加的图片都可用于本路由。条目可选的 `productModel` 作为产品的 `model` 选项传给安装；省略它就不下发该选项，这正是希望由安装自身默认模型作答的部署所需的配置。

`effort` 与 `thinking` 对该路由上的每个请求原样传入查询。它们是路由级而非请求级的，因为该路由不发布任何推理档位：设置 `GenerateOptions.reasoningEffort` 的请求会在缝处以 `UNSUPPORTED_REASONING_EFFORT` 失败。

`queryTimeoutMs` 限定的是一次查询中消息之间的间隔，而不是答案本身的时长。查询要求下发部分助手事件，这些事件在安装仍在工作时到达，因此看门狗在进展证据上重新计时，只有在安装静默时才到期。到期抛出 `LlmError('TIMEOUT')`；更早的调用方中止抛出 `ABORTED`。

`sessionContinuity` 选择一步发送什么。在默认的 `per-session` 下，一个 harness 会话的各步共用一个产品会话，每一步只发送该会话尚未持有的那一轮，于是安装从自己的 prompt 缓存中读取前缀。在 `per-query` 下，每一步把整段会话发给自己的一次查询，不持久化任何东西也读不回任何东西；一次十步的探针在这种方式下量到 114,439 缓存写入 token 且无缓存读取，而 resume 时是写入 14,606、读取 69,212。当某个安装的 resume 表现异常，或者不能接受向运维方的配置目录写入转录时，选 `per-query`。

`resumableSessionLimit` 限定路由同时保持可 resume 的产品会话数量。它既是内存上界，也是清理策略：驱逐最久未用的那个会删除它的转录，而这正是会话永不结束的 harness 进程所依赖的。默认值 64 为当前消费方中扇出最宽的场景——Proving Ground bench 的 18 个 cell——留出了并行运行数次的余量。

## 一次请求如何渲染

渲染是缝所交付请求的纯函数，而该请求本身派生自会话日志，因此本包发送的一切都可由日志重建。进入查询的有四样东西：

- **system prompt。** `GenerateOptions.system` 成为查询的自定义 system prompt，取代产品自身的预设而非追加其后。没有 system prompt 的请求发送一个空串，同样取代该预设。
- **prompt 文本。** 先是一行阅读指引，然后是按日志顺序的整段会话。每个元素都由 `dsh-` 前缀的标签框定：`<dsh-user>`、带每次请求调用嵌套 `<dsh-tool-call id name>` 的 `<dsh-assistant>`、每条结果一个 `<dsh-tool-result id status>`，以及会话内部出现的 system 消息所用的 `<dsh-system>`。属性值会转义；当任何被渲染内容自身含有该前缀时，整次渲染改用第一个空闲的编号前缀（`dsh2-`、`dsh3-`……），因此没有任何消息会被读成框架。
- **图片。** 消息或工具结果中的图片留在原来的位置：文本在那里断开，查询发送一条用户消息，其内容依次为带框文本与图片，每张图片是一个 base64 块。日志与渲染只持有图片的[附件引用](../../attachment/attachment/README.md)。路由在查询即将开始时才从 `ctx.attachments` 读取字节，并且只读取该查询所发送的消息中的图片；模型不会按原尺寸读取的图片由路由[缩小](#pictures-beyond-the-model-apis-limits)。不含图片的 prompt 是一个字符串。
- **工具。** `GenerateOptions.tools` 成为名为 `dsh` 的进程内 MCP 服务器的工具，经 MCP 低层处理器提供，因此每条 harness 描述与 JSON Schema 原样抵达模型——与 `request/header` 所记录的字节相同。查询挂载该服务器，并且只允许它所提供的名字，限定为 `mcp__dsh__<tool>`。不带工具的请求不构建服务器，也不允许任何名字。

该服务器不执行任何东西。它的处理器用一句固定文本回应每次调用，因为产品会在查询结束前运行它刚请求的那次调用；真正的调用随后由 harness 执行，与其他每一个 provider 完全一致。产品自身的工具保持关闭（`tools: []`），文件系统设置同样关闭（`strictMcpConfig: true`、`settingSources: []`），权限模式从不提问且拒绝未预先批准的一切。harness 的取消信号驱动 SDK 的 abort controller，SDK 拉起的 CLI 交由 `ctx.subprocess` 接管，由它拥有该进程树与终止阶梯。

消息文本以文本的形式抵达模型。产品会在收到的每条消息里寻找 `@` 提及，把路径替换为该文件的内容，把 agent 名替换为启动该 agent 的指令，并把 `/command` 形式的消息当作命令运行。这样，仅仅含有此类文本的工具结果或文件，就会让它打开 harness 从未读取的文件，运维方的登录凭据文件也不例外。因此每次查询都设置 `CLAUDE_CODE_DISABLE_ATTACHMENTS=1`，让提及保持原样；同时禁止产品自行读取任何文件（`permissions.deny: ['Read(//**)']`），并传入 `--disable-slash-commands`。三者都不可配置，其中的环境变量覆盖 `env` 中的同名项。位于本路由与安装之间的程序必须把这三项全部传递下去。

安装所持有的会话与日志所记录的一致，不会更少。它自己会在产品会话接近某个上限时对其做摘要，而运维方的环境变量可以调低这个上限；那样模型作答所依据的内容就会少于 harness 日志所说的展示内容。因此每次查询都设置 `DISABLE_AUTO_COMPACT=1`，同样覆盖 `env`。超出模型窗口的会话则会被拒绝，本路由将其报告为 `CONTEXT_WINDOW_EXCEEDED`，由[压缩](../../compaction/compaction-basic/README.md)负责恢复。

查询运行在发起请求的 harness 会话的工作目录里：`session.header.cwd`，即会话创建时的 `meta.cwd`，插件通过请求的 `sessionId` 从会话存储读取它（插件在 `llm` 与 `subprocess` 之外还注入 `sessions`）。安装自己的外壳会把该目录作为工作目录告诉模型，因此在自己 worktree 里的项目部门被告知的就是那个 worktree，而查询创建的产品会话也归档在该目录之下。不指名任何会话的请求——手工构造的一次性请求——以及未记录目录的会话，在 harness 进程自己的目录里运行。指名了存储所不持有的会话的请求，在任何查询之前就以 `UNKNOWN_SESSION` 失败：缝从存活的会话盖上会话身份，因此未知的 id 是调用方的错误，而不是一个没有目录的会话。

查询的轮次上限是一条助手消息，这正是“一次 `generate()` 等于一次模型响应”的保证。发起工具调用的回复会触及该上限——产品作答、运行所提供的调用，就再没有剩余轮次——SDK 将其报告为携带该回复的 `error_max_turns`。对本路由而言，这是发起工具调用的答案的正常终止，而非失败。

## 一步如何抵达安装

`per-query` 下的一步把上面那整段 prompt 发给一次不持久化任何东西的查询。`per-session` 下的一步只在尚无产品会话持有该会话时才这么发送；否则它 resume 持有该会话的那一个，并发送产品自身答案之后的那些带框元素——标签相同，但不带阅读指引、也不带 `<{ns}-conversation>` 外层，因为它们所属的会话已经在那个产品会话里打开着。

只有当产品会话所持有的正是 harness 日志所持有的那段会话时，resume 才是正确的，而路由逐步证明这一点。它随每个产品会话记录：该会话创建于哪个目录、被发送过请求中的多少条消息，以及对为这些消息所发送的一切取的 SHA-256 摘要——system prompt、所提供的工具定义、模型 id，以及这些消息的带框元素和其中图片的引用。引用的 id 由图片的字节得出，因此同一位置换成另一张图片会改变摘要。下一步从自己的请求重算该摘要，并且只有在其查询运行在记录所指的目录里、请求已超出该记录、把产品的答案作为紧随其后的那条消息携带、不携带产品未曾写下的更多助手消息，且摘要相符时才 resume。移动了的目录、压缩、被插入的消息、变更的 system prompt 或工具集，以及回退的重试，各自都会让其中一项不成立，于是以新的产品会话跑一次全新查询。不带 `sessionId` 的请求——手工构造的一次性请求——没有可续的会话，始终是全新的。

带有自身用途的请求（压缩或会话标题）有自己的产品会话。如果它接续的就是会话本身，它会用会话的记录通过同样的检查，然后 resume 会话的产品会话，但不把自己这一轮加进去（`persistSession: false`）：安装从缓存读取会话，下一步看到的产品会话仍是上一步留下的样子。当 [`dsh-compaction-basic`](../../compaction/compaction-basic/README.md) 以 `summaryInput: conversation` 运行时，摘要请求就是如此；如果只携带被替换的范围，它会把该范围再次写入缓存。

一步走了哪条路径记录在答案上：finish chunk 以适配器 replay state 的形式携带 `{ continuity, productSessionId, fallback?, answeredBy, prefixUsage? }`，缝将其原样记入 `assistant/chunk`，并在组装后的 `assistant/message` 上再记一次。`fallback` 说明 `per-session` 路由为何仍跑了全新查询——`no-session-id`、`no-record`、`cwd-changed`、`history-rewound`、`answer-missing` 或 `prefix-changed`。`answeredBy` 是写下该答案的模型，用的是安装对它的称呼；消息自身的 `model` 则是目录 id。`prefixUsage` 列出[含有许多图片的一步](#a-step-with-many-pictures)在自身查询之前的各次查询所用的量。

resume 需要 `persistSession: true`，因此安装会在运维方自己的配置目录下写入该产品会话的转录，按查询运行的目录归档。路由在某条记录离开表时，从该记录所指的目录删除它所创建的对应转录：不匹配后被替换、超出 `resumableSessionLimit` 被驱逐、某一步未交付答案后被丢弃，或插件卸载时被释放。路由未曾创建的转录绝不触碰，而存储拒绝删除时只会留下一个文件，不会让该步骤失败。

<a id="a-step-with-many-pictures"></a>

## 含有许多图片的一步

服务把每个请求存储到一个标记为止，安装把该标记设在最后一个内容块上；服务从下一个请求的标记向前查找已存储的部分，[最多查找 20 个块](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)，带标记的那个块也计算在内，因此已存储部分之后最多可以有 19 个新块。一张图片占三个块：图片本身、它后面的文本，以及安装为它添加的一行。因此含有五张图片的一步就可能使会话超出查找范围，于是整个会话被重新写入。在该服务上的测量结果：新增不超过 22 个块的请求全部找到了会话；一步含 8 张图片时，10 个请求中只有 3 个找到。路由依据的是文档所写的数字。

路由统计自已存储部分以来的块数（包括上一个答案的块），并分阶段存储超出范围的消息：一次查询以该消息开头的若干块 resume 产品会话，截止到范围之内的一张图片，并在模型开始作答时立即中断。它不被保留，因此会话不包含它。下一阶段能找到这一部分，该步骤自身的查询也能找到，而后者照常发送整条消息。八张图片需要一次这样的查询，二十张需要三次。每次都从缓存读取会话，并为模型停止之前写下的少量 token 付费。分阶段之后，8 张与 20 张图片的 10 个请求都全部找到了会话。

没有得到答案的阶段会结束存储，步骤继续进行。调用方的取消会同时结束两者，而产品会话仍可 resume。不含图片的消息只有一个块，从不需要分阶段。

<a id="the-context-window-of-a-model"></a>

## 模型的上下文窗口

每个结果都写明作答模型的上下文窗口。从第一个答案起，路由对该目录条目使用这个数字，取代所配置的 `contextWindow`；二者不同时，对每个模型在进程日志中说明一次。agent loop 在每一步解析窗口，并把变化后的窗口作为 [`request/context`](../../../docs/subsystems/session.md) 记入会话，上下文计量显示的就是它。

当某个模型[拒绝了请求](#a-model-that-declines)、由另一个模型接续该会话时，一个条目就有多个作答模型。缝在询问条目的窗口时不指名会话，因此对所有会话都以所报告的最小窗口为准：本可容纳更多的会话会比其窗口所要求的更早被压缩，而没有会话会超出自己的窗口。

窗口说明能放下多少。会话在多少 token 时被压缩，是关于成本与质量的选择，由 `dsh-compaction-basic` 的 `thresholdTokens` 决定。

<a id="pictures-beyond-the-model-apis-limits"></a>

## 超出模型 API 限制的图片

图片会留在历史中，因此一张被模型 API 拒绝的图片会让之后的每一步都失败。[附件存储](../../attachment/attachment-local/README.md)接受不超过 5 MiB、4000 万像素的文件，对单边长度没有限制。模型 API 接受的[比这更少](https://platform.claude.com/docs/en/build-with-claude/vision#request-limits)：每张图片以 base64 计为 5 MB 或 10 MB（取决于平台），单边不超过 8,000 像素；一个请求含有超过 20 张图片时，单边限制更低。模型以边长 28 像素的方块读取图片，每个方块一个 token，最多 4,784 个。

路由把图片缩小到单边不超过 2,000 像素（即含有大量图片的请求的限制）且不超过 4,784 个方块，保持其存储格式，并在图片后面用一行说明。已安装的程序会选择同样的尺寸，但它会在整条消息之后用自己的一行写明所选的尺寸，在不被保留的查询中也是如此。这样一来，一条消息[已存储的开头](#a-step-with-many-pictures)就会以这样的行而不是以图片结束，会话会为每个阶段重新写入一次。

其余的事由路由交给该程序：

- 它对以 base64 计超过 5 MB 的图片重新编码。
- 当请求中的图片多于模型所接受的数量时，它用一条说明替换最早的那些。
- 当模型 API 仍然拒绝某张图片时，它在图片的位置放上一条说明，再问一次。

以上是对该程序所发请求的观察，不是所固定的 SDK 的承诺。`tests/stand-in-model.e2e.ts` 针对已安装的程序，在全新查询与 resume 的查询中重复验证第一条和最后一条，并验证该程序不会为路由已缩小的图片添加任何行。

该程序不会把整个请求控制在模型 API 对单个请求的 32 MB 上限之内。图片可能远在上下文窗口填满之前就达到这个重量：经程序重新编码的图片以 base64 计约 0.7 MB 一张，约 47 张即达到上限。这样的请求以 `CONTEXT_WINDOW_EXCEEDED` 失败，图片数量超过模型 API 所接受数量的请求与超出窗口的会话也是如此；[压缩](../../compaction/compaction-basic/README.md)通过浓缩会话来应对这三种情况。

<a id="a-model-that-declines"></a>

## 模型拒绝请求时

模型可能拒绝一条请求。产品随后会让另一个模型作答，并在自己进程的剩余时间里一直使用它，但本路由的每次查询都是一个独立的进程。因此由路由来保留这次更换：当产品以一条关于主会话的 `model_refusal_fallback` 消息报告它时，路由向发起请求的会话的日志追加 [`request/model-switch`](../../../docs/subsystems/session.md#the-model-change-event-requestmodel-switch)，写明拒绝的模型、作答的模型，以及产品对原因的说明。该会话此后在该目录 id 上的每个请求都直接询问新模型，压缩请求与标题请求也包括在内。记录在报告到达时写入，而不是随答案写入，因此答案失败后的重试同样询问新模型；从该日志恢复或 fork 的会话也沿用它，即使压缩已经替换了更换前后的消息。若第二个模型随后也拒绝，则是第二次更换。

除此之外，没有任何情况会更换模型。过载、被限速或不可用的模型由其他消息报告，下一步仍会询问它。路由绝不重复被拒绝的请求，也绝不改写它；在更换模型之前带着自己的说明再问一次拒绝方的，是产品。若拒绝方在第二次作答，它仍是该会话的模型，不留下任何记录。不指名会话的请求没有日志，因此为它报告的更换随其答案一同结束。新会话或另一个目录 id 从其配置的 `productModel` 开始。

被拒绝的响应不属于答案。模型在拒绝之前可能已写出文本和完整的工具调用，而产品会在它们到达时就发布；路由会丢弃产品撤回的消息，以及产品的说明所指明的被拒绝的响应，因此 agent loop 只运行最终成立的那份响应中的调用。

## 返回什么

查询的助手消息变为 chunk 流：其 text 块合并后非空时作为一个 text 块，随后按发布顺序每个 `tool_use` 块一个 tool-call 块，然后是用量，最后是 finish（回复发起了调用则为 `tool-calls`，否则为 `stop`）。一条 API 消息可能拆成数条助手消息、每块一条，因此两者都跨整次查询读取。thinking 块被忽略。调用名会剥去 `mcp__dsh__` 限定——直接使用 harness 原名的回复同样接受——其参数是 API 已解析输入的再序列化，正是缝端到端携带的形式。调用 id 按响应铸造为 `<result uuid>-<序号>`，因此在会话内唯一，并对回应它的工具结果保持稳定。token 计数直接映射——产品本就把未缓存输入与缓存读写分开上报，这正是缝自身的不相交约定。

回复调用了本次请求未提供的名字属于 provider 失败，绝不静默丢弃：`MALFORMED_RESPONSE`。助手消息既无文本又无调用的查询是 `EMPTY_RESPONSE`，默认重试策略会重试它。

## 错误

目录未声明的模型为 `UNKNOWN_MODEL`，指名了会话存储所不持有的 harness 会话的请求为 `UNKNOWN_SESSION`，组合中没有附件存储时的图片，或嵌套在另一个工具结果之内的工具结果中的图片，为 `UNSUPPORTED_CONTENT`；存储无法读取的图片沿用存储自己的 `ATTACHMENT_*` code，对象缺失时为 `ATTACHMENT_NOT_FOUND`，无法缩小的图片为 `ATTACHMENT_READ_FAILED`。以上都发生在任何查询之前。默认重试策略不会重复其中任何一种，持有先前消息的产品会话仍可 resume。主机在 subprocess 缝的 PATH 上没有 `claude` 时为 `MISSING_EXECUTABLE`。空闲到期与调用方取消分别为 `TIMEOUT` 与 `ABORTED`。回复不可用为 `MALFORMED_RESPONSE` 与 `EMPTY_RESPONSE`，查询结束却未发布结果为 `STREAM_CLOSED`。stop reason 为 `refusal` 的结果为 `REFUSAL`：模型拒绝了请求，且没有其他模型接手，无论它此前写过什么；消息中带有产品的说明，默认重试策略不会重复它。其他不携带答案的结果依据它上报的全部 code、terminal reason、stop reason 与消息分类：先为因大小而被拒绝的会话给出 `CONTEXT_WINDOW_EXCEEDED`，依据是 terminal reason 为 `blocking_limit`、`prompt_too_long` 或 `image_error`、API 状态为 413、“Prompt is too long”这几个字，或缝的共享分类器的识别，再判断安装的用量限制，然后按结果子类型给出——没有工具调用却触及轮次上限为 `MAX_TURNS`，预算上限为 `QUOTA`，结构化输出重试耗尽为 `MALFORMED_RESPONSE`，执行期间失败为 `PRODUCT_ERROR`，而产品自己标记为失败的成功结果携带的是产品自身请求的 API 失败：其 `api_error_status` 为 429 时为 `RATE_LIMIT`，否则为 `TRANSPORT`，二者都值得重试，且在产品上报了该状态时都把它作为失败的 `status` 携带。SDK 以抛出而非发布结果的方式报告的失败成为 `TRANSPORT`，其消息中带有渲染后的 cause 链；结果发布之后的抛出会被丢弃，因为结果才是该次查询对自身的交代——除非是 harness 停止了该查询，此时 `TIMEOUT` 与 `ABORTED` 优先于产品已发布的任何内容。

### 安装的用量限制

订阅的用量窗口——五小时的 session limit、每周的 weekly limit——是安装的状态而非某一次请求的状态：一旦耗尽，这条路由上的每次查询都会被拒绝，直到几分钟到几小时后窗口重置。本路由把这种拒绝分类为缝的 `QUOTA`，默认重试策略不会重复它，并在产品说明了重置时刻时以 `providerRetryAfterMs` 携带到那一刻的延迟。识别它的信号有两个，按此顺序。结构化的信号是 SDK 的 `rate_limit_event`：发布过一条 `status: 'rejected'` 事件的查询是被该窗口拒绝的，其 `resetsAt`（unix 秒）就是重置时刻。有记录的信号是产品写进结果文本的提示——成功子类型带 `is_error: true`、`terminal_reason: 'api_error'` 与 `result: "You've hit your session limit · resets 8:20pm (UTC)"`，这正是 2026-09-27 撞上限制的那次运行的会话日志所持有的、也是它们唯一持有的证据；缝的共享 `isQuotaExceededError` 识别产品这一族提示，`quotaResetDelayMs` 读出以 UTC 钟点陈述的重置。SDK 以抛出方式报告的拒绝依其渲染后的 cause 链适用同一分类。产品上报而两种信号都没有的 429 是请求速率限制 `RATE_LIMIT`，重试策略按自己的延迟重复它。失败消息保留产品自己的措辞，因此运维方读到的是提示以及产品所说的重置；调度方读的是 code 与延迟（[运行器](../../improvement/environment-runner/README.md#a-route-limit-ends-the-run)据此结束 cell，[fleet](../../improvement/fleet/README.md#a-route-limit-stops-the-route)据此停止该路由）。

## Model Experience

### 查询 prompt

#### What the model sees

该安装的模型把 harness 的 system prompt 原样读作自己的 system prompt——外面套着产品自己的一层外壳，本包既不撰写也无法查看它，这是一项会话日志无法重建的模型可见输入，不过它所陈述的工作目录正是 harness 会话自己的、记录在会话头部里的那一个——然后读到会话本身，其中下面的 `{ns}` 是标签前缀（内容未与之冲突时为 `dsh`），消息文本、调用 id 与参数来自会话。全新的一步以携带阅读指引与全部元素的一段 prompt 文本交付它；被 resume 的一步只把最新的元素交付进产品会话已经持有的转录中，另有该会话记作上一次调用工具结果的那句固定文本，它早于 harness 运行真正的调用——那是本包的常量，放在日志自身的工具调用所决定的位置上，并被随后作为本步骤 `<{ns}-tool-result>` 出现的真实结果取代。图片作为原生图像块位于其前后两行之间；没有按原尺寸显示的图片，其后是下面的那一行。产品会为每张图片添加自己的一行，会话日志中没有这一行：在产品会话被持久化期间，它所保留的副本的路径。在会话之外，模型把本次请求的 harness 工具看作名为 `mcp__dsh__<tool>` 的原生工具，各自携带未经改动的 harness 描述与 JSON Schema，并像请求任何工具那样请求一次调用：每一步一个 API 轮次，无需遵守 prompt 协议，也无需把参数编码成 JSON 字符串。

##### 指引原文

```markdown
Answer the last turn of the conversation below. Elements tagged `<{ns}-…>` are the harness's framing; everything between them is the conversation.
```

##### 缩小的图片之后的那一行

```markdown
[The picture above has {width}x{height} px and is shown at {shown width}x{shown height}. Multiply its coordinates by {factor} for the original.]
```

#### Token effect

输入随历史增长的方式与带密钥路由完全一致，另加固定的框架标签，以及全新一步上的那一句指引。被 resume 的一步只发送最新一轮的元素，因此该路由每步传输的是那一轮而非整段会话；模型读到的内容两种方式下相同。每张图片会增加模型 API 按其缩小后尺寸计算的输入 token。工具 schema 每次请求都作为原生工具定义发送，与带密钥路由一致。产品自身的外壳还会增加一部分本包不度量的固定开销。

#### KV Cache effect

在 `per-session` 下，会话是安装可以读回的稳定前缀，含有许多图片的一步以及压缩整个会话的请求也是如此：一次十步的探针会话报出 69,212 缓存读取 token 对 14,606 写入，而每步发送整段会话时是写入 114,439、读取为零。每一个开启新产品会话的步骤——一段会话的第一步，以及 `continuity` 记录所指明的每一次回退——都会重新写入自己的整段前缀；会话刚换到的模型所作的第一次答案也是如此，仅此一次，因为每个模型各有自己的缓存。在 `per-query` 下，没有任何一步复用前缀。两种模式下，产品上报的缓存读写都原样透传到缝的用量中。

### 回复

#### What the model sees

本包不添加任何内容。回复中的文本与工具调用成为 agent loop 记录并组装的 harness 内容块，harness 产出的工具结果在下一次请求的会话中作为 `<{ns}-tool-result>` 元素返回。

#### Token effect

生成的 token 遵循该路由所配置的 effort 与 thinking 策略；只有 loop 保留的块会影响后续输入。

#### KV Cache effect

保留的响应块追加到下一次请求的会话中。在 `per-session` 下，产品会话已经持有它写下的那个答案，因此这种增长延长的是可复用前缀而不是改变 prompt；在 `per-query` 下，它改变下一个 prompt，且什么都不会被复用。

## Known Limitations and Deferred Work

- **每一步仍要付一次全新的进程启动** —— resume 复用的是会话，不是进程。一次在同样十步上持有单个流式查询的探针量到相同的缓存读取占比，进程启动只有一次而非十次、墙钟少约 26%，但被持有的查询会在创建时冻结 system prompt、挂载的工具与模型，而 `GenerateOptions` 是按请求携带它们的（[Agent Note](../../../.agents/notes/proposed/architecture/2026-09-08-claude-code-route-session-continuity.md)）。
- **harness 进程遗弃的产品会话会比它活得更久** —— 路由在记录离开表时删除它所创建的转录，但在两步之间被杀死的进程会为每段存活会话在运维方的配置目录里留下一份转录。路由不会为孤儿去扫那个目录，因为它没有创建过的转录可能是运维方自己的工作。
- **产品会为收到的每张图片保留一份副本** —— 在产品会话被持久化期间，该程序把其中的图片写到临时目录的 `claude-<uid>/` 之下。删除转录不会删除它们，路由也不会删除，因为它们的位置由该程序自行决定。在 `env` 中设置 `CLAUDE_CODE_TMPDIR`，可以把它们移到由运维方清理的目录。
- **一步含有超过 18 张图片时可能失去已缓存的会话** —— 仅最后的文本与安装在图片之后添加的那些行就已超出服务文档所写的查找范围，无论先存储什么。含有 20 张图片的 10 个请求中，服务仍然全部找到了会话。
- **模型更换之后的第一步若含有许多图片，可能失去已缓存的会话** —— 此时该程序会在这一步的每次查询之后加上一行写有新模型名称的 system 文本，因此已存储的开头以这一行结束，而消息本身并非如此开头。
- **阶段的用量在该步骤的 replay state 上，不在其用量中** —— 步骤的用量度量的是会话，token meter 把它读作会话的大小，因此对所有答案的用量求和不包含各阶段。该程序写入同一产品会话后续查询结果中的账单也不包含它们：只有该阶段自身查询的结果中有。对于 150,000 token 的会话，一个阶段的花费大约相当于多一个没有输出的步骤。
- **所报告的窗口随进程一起被遗忘** —— 恢复长会话的 harness 在第一个答案之前按所配置的数字决定是否压缩，因此配置必须写入正确的数字。
- **被模型 API 拒绝的图片会让之后的每一步多付出一次被拒绝的请求** —— 该程序每次都先带着图片询问，而答案以它的一条图片已被移除的提示开头。
- **不会发现模型不接受图像输入** —— 每个目录条目都声明支持图片。若安装的 `env` 指向这样的模型，它仍会收到图片。
- **被 resume 的会话携带 harness 日志所没有的排队调用文本** —— 产品把所提供服务器的固定回答记作上一次调用的工具结果，因此被 resume 的模型会在 harness 真正的结果之前读到它。它是插入在日志的工具调用所决定位置上的常量，而非自由文本，但它确实是一段由本包重建、而非从日志读出的模型可见字符串。
- **产品的 system prompt 外壳无法由会话日志重建** —— system prompt 由 harness 撰写，但安装会用本包既不写入也看不到的文本将其包裹，因此 `request/header` 记录了除该外壳之外的一切。产品添加的关于图片的行同样不在日志中。
- **产品会话会保留被拒绝的响应留在其中的内容** —— 模型拒绝之前写下的部分，以及产品对此的说明，都留在后续步骤所恢复的产品会话里，因此恢复后的模型会读到 harness 日志所没有的文本。日志记录的是模型已更换以及原因，从不记录被拒绝的文本。
- **每个 harness 会话各自发现更换** —— 已更换模型的会话所启动的 subagent 有自己的日志，会先询问所配置的模型；只有 fork 继承这次更换。
- **ACP 客户端看不到模型更换** —— [`dsh-headless`](../../bundle/headless/README.md) 把它打印到 stderr，[Web 会话界面](../../client/runtime/README.md#model-retry-projection)在答案上方显示它，而 ACP 服务器只发送已提交的 assistant 文本，因此其用户只能在会话日志里看到这次更换。
- **`maxTokens`、`temperature`、`topP`、`seed` 与 `stop` 被丢弃** —— 产品的查询选项没有对应项，而缝的契约是：线路上没有对应字段的适配器丢弃该字段。
- **不发布任何推理档位** —— `effort` 与 `thinking` 是路由级配置，因此 `agent/request` 无法像在带密钥路由上那样逐步改变推理档位。
- **产品会在轮次上限终止查询前运行一次所提供的调用** —— 其处理器不执行任何东西、只返回一句固定文本，但产品仍要花掉这次往返；请求了多次调用的回复，其全部调用都会在查询结束前以同样方式被回应。
- **没有 settings 缝热更新** —— 路由事实在加载时解析一次，不同于按请求重读 `ctx.settings` 区块的带密钥适配器。补上它需要一个 settings 命名空间以及带密钥适配器所用的原子路由替换。
