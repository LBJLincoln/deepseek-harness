# Agent Note: Claude Code 路由上的图片

Status: implemented

[English](2026-12-22-claude-code-route-pictures.md) | 中文

## Problem

[`dsh-llm-claude-code`](../../../../packages/llm/llm-claude-code/README.md) 曾只声明文本输入，并拒绝含有图片的请求，因为它的查询把会话作为一个 prompt 字符串携带。[`read_image`](2026-08-10-minimal-read-image-tool.md) 在未声明图像输入的路由上会拒绝执行，因此该路由上的 agent 可以画出图表或截取屏幕，却从来看不到结果。在真实工作中，它交付了没有任何人看过的图表。

图片还有文本所没有的后果。它会留在历史中，因此一张被模型 API 拒绝的图片会让该会话之后的每一步都失败。附件存储接受这样的图片：不超过 5 MiB（以 base64 计为 7 MB）、4000 万像素，对单边长度没有限制；而模型 API 的上限是单边 8,000 像素，一个请求含有超过 20 张图片时则更低。

## Decision

渲染保留原有的框架，并把每张图片放在它的位置上。不含图片的会话渲染出的字符串与纯文本会话一直以来的结果相同。含有图片的会话渲染为由带框文本与附件引用组成的列表，路由所用的每种形式都是如此：整段、前缀与续接。渲染仍是同步的，仍是请求的纯函数。

- **查询。** `queryPrompt` 原样传递字符串。对于列表，它从 `ctx.attachments` 读取每张图片，并产出一条由文本块与 base64 图片块组成的用户消息。它在路由决定采用全新查询还是 resume 之后运行，因此被 resume 的一步只读取自己那一轮的图片。
- **连续性摘要。** 含有图片的前缀，其摘要取自该列表，列表以附件引用指明每张图片。引用的 id 是字节的哈希，因此摘要无需读取图片就覆盖了它们。
- **失败。** 存储无法读取的图片会让该步骤在查询开始之前失败，以携带存储自己的 `ATTACHMENT_*` code 的 `LlmError` 报告。缝只上报 harness 自己的错误类的 code，因此原样抛出存储的错误，到达时会变成 `UNKNOWN`。产品会话保持原样，因为没有向它发送任何内容。
- **大小。** 路由发送存储中的原始字节，并依靠已安装的程序把它们控制在模型 API 的限制之内。该程序的具体做法列在 [README](../../../../packages/llm/llm-claude-code/README.md#pictures-beyond-the-model-apis-limits) 中。

`listModels` 与 `resolveModel` 为每个条目声明 `['text', 'image']`。基础 profile 挂载了附件存储与 `dsh-tool-fs`，因此 `claude-code` profile 此前就提供 `read_image`；使该工具得以成功的是这项声明。

## Alternatives considered

**在 `read_image` 处拒绝一切超出模型 API 限制的图片。** 该工具服务于所有路由，却要携带某一个 provider 的数字。它会拒绝本路由的程序能够缩小并展示的文件，例如按印刷分辨率绘制的图表，而且它看不到用户附加的图片。

**在渲染时用文本替换过大的图片。** 路由就需要把这些限制作为配置，并扣下程序本可展示的图片。若某个程序不再缩小图片，这仍是可用的修复办法：那时端到端测试会失败。

**由路由缩小图片。** 程序反正会缩小它，第二次缩小会损失细节。路由还会因此依赖一个图像库。

**把每个 prompt 都作为带块的用户消息发送。** 不含图片的步骤会以不同于以往的途径抵达程序，却没有任何收益。

**把文本保持为一个字符串，把所有图片放在其后。** 模型就得按编号把图片与工具结果对应起来。消息 API 接受任意顺序的文本与图片。

**把图片放进产品所记录的 MCP 工具结果。** 所提供的服务器在 harness 运行该调用之前就作答，那时还没有图片。

## Consequences

该路由上的 agent 能看到它读取的图片以及用户附加的图片，从工具调用之后的那一步开始，以后每一步都能看到。一张图片按其尺寸花费输入 token：先是一次全额，之后来自 prompt 缓存。

产品会为每张图片添加一行会话日志所没有的文本，并在自己的临时目录中保留每张图片的副本。二者都作为限制记录在包的 README 中。

位于路由与安装之间的程序必须把图片块传递下去。只传递文本块的程序会使展示图片的步骤失败。

## Verification

该包的 `tests/render.spec.ts`、`tests/continuity.spec.ts`、`tests/prompt.spec.ts` 与 `tests/adapter.spec.ts` 覆盖每张图片的位置、摘要、内容块与失败 code。`tests/stand-in-model.e2e.ts` 从已安装程序的请求中读出：在全新查询与 resume 的查询中，存储的字节都在原来的位置抵达模型 API；一张宽 9,000 像素的图片与一张以 base64 计超过 5 MB 的图片都在限制之内抵达；API 拒绝某张图片时会话仍能继续。`examples/headless-agent` 的 `picture` 快照通过组装后的 `claude-code` profile 运行 `read_image`，并固定会话日志中的引用。
