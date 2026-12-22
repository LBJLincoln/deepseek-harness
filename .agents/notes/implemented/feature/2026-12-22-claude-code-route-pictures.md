# Agent Note: Pictures on the Claude Code route

Status: implemented

English | [中文](2026-12-22-claude-code-route-pictures.zh.md)

## Problem

[`dsh-llm-claude-code`](../../../../packages/llm/llm-claude-code/README.md) declared text input only and refused a request that held a picture, because its query carried the conversation as one prompt string. [`read_image`](2026-08-10-minimal-read-image-tool.md) refuses on a route that does not declare image input, so an agent on this route could draw a chart or take a screenshot and never look at it. On real work it handed in charts that nobody had seen.

A picture also has consequences that text does not have. It stays in the history, so one that the model API refuses would fail every later step of the session. The attachment store admits such pictures: up to 5 MiB, which is 7 MB as base64, and 40 million pixels with no limit per side, where the model API stops at 8,000 pixels a side and lower in a request with more than 20 pictures.

## Decision

The rendering keeps its framing and stands each picture at its place. A conversation without pictures renders to the same string as a conversation of text always did. One with pictures renders to a list of framed texts and attachment references, in every form the route uses: whole, prefix, and continuation. The rendering stays synchronous and a pure function of the request.

- **The query.** `promptContent` hands a string on unchanged. For a list it reads each picture from `ctx.attachments` into the text blocks and base64 picture blocks of one user message. It runs after the route has decided between a fresh and a resumed query, so a resumed step reads only the pictures of its own turn.
- **The continuity digest.** The digest of a prefix with pictures is taken over the list, which names each picture by its attachment reference. The reference's id is the hash of the bytes, so the digest covers the pictures without reading them.
- **Failures.** A picture the store cannot read fails the step before its query starts, as an `LlmError` with the store's `ATTACHMENT_*` code. The seam reports only codes of the harness's own error class, so the store's error thrown as it is would arrive as `UNKNOWN`. The product session is left as it is, because nothing was sent to it.
- **Size.** The route scales a picture that is too large for the model to the size the installed program would choose, and states both sizes in a line behind it. For the weight of a picture and the number of them it relies on the program; the [README](../../../../packages/llm/llm-claude-code/README.md#pictures-beyond-the-model-apis-limits) lists what that does.
- **A full window.** The token meter prices a picture by its pixels, one token for 750 of them after scaling to 2,000 pixels a side. In recorded sessions on this route a picture cost 1.0 to 1.2 times that. Priced by the length of its reference, about 45 tokens, a conversation of pictures looks almost empty: compaction finds nothing to condense, and the session ends when the model refuses it.
- **A request refused for its size.** The program reports a conversation longer than the window with the terminal reason `prompt_too_long`, and one whose pictures are heavier than 32 MB together or more than the model API takes with `image_error`, in words that the shared classifier does not know. The route reports all of them as `CONTEXT_WINDOW_EXCEEDED`, so compaction condenses the conversation and the step is asked again.

`listModels` and `resolveModel` declare `['text', 'image']` for every entry. The base profile mounts the attachment store and `dsh-tool-fs`, so the `claude-code` profile offered `read_image` before; the declaration is what makes the tool succeed.

## Alternatives considered

**Refuse at `read_image` every picture beyond the model API's limits.** The tool serves all routes and would carry one provider's numbers. It would refuse files that this route's program scales and shows, which a chart drawn at print resolution is, and it does not see pictures a user attaches.

**Replace an oversized picture by a text in the rendering.** The model would not see a picture that it can read at a smaller size.

**Let the program scale a picture.** It chooses the same size, and the route would need no image library. It also adds a line with both sizes behind the whole message, in a query that is not kept too, and then the [stored beginning of a message with many pictures](../bug-fix/2026-12-22-claude-code-route-cache.md) is never found. In nine recorded sessions of 2026-12-22, 25 of 91 pictures were longer than 2,000 pixels.

**Drop the oldest pictures of a request that is too heavy.** The product session holds them, so the route would send the whole conversation anew, which costs as much as condensing it, and the pictures would be gone without a summary of what they showed.

**Send every prompt as a user message with blocks.** A step without pictures would reach the program by another way than before for no gain.

**Keep the text in one string and put all pictures behind it.** The model would have to match pictures to tool results by number. The message API takes text and pictures in any order.

**Put a picture in the MCP tool result that the product records.** The offered server answers before the harness runs the call, so no picture exists at that time.

## Consequences

An agent on this route sees the pictures it reads and the ones a user attaches, in the step after the tool call and in every later one. A picture costs input tokens for its size, once in full and then from the prompt cache.

The product adds a line about each picture that the session log does not hold, and keeps a copy of each picture in its temporary directory. Both are recorded as limitations in the package README.

A program between the route and the installation has to pass picture blocks on. One that passes only text blocks fails the steps that show a picture.

## Verification

`tests/render.spec.ts`, `tests/continuity.spec.ts`, `tests/prompt.spec.ts`, `tests/picture-size.spec.ts`, and `tests/adapter.spec.ts` of the package cover the place of each picture, the digest, the blocks, the sizes, and the failure codes. `tests/stand-in-model.e2e.ts` reads from the requests of the installed program that the stored bytes reach the model API at their place in a fresh and in a resumed query, that a picture 9,000 pixels wide and one heavier than 5 MB as base64 arrive within the limits, that a session goes on when the API refuses a picture, and that a conversation refused for its size arrives as `CONTEXT_WINDOW_EXCEEDED`. `tests/pictures.spec.ts` of `dsh-compaction-basic` condenses a conversation whose window is filled by pictures. The `picture` snapshot of `examples/headless-agent` runs `read_image` through the assembled `claude-code` profile and pins the reference in the session log.
