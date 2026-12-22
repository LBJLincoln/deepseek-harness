# Agent Note: Message text on the Claude Code route stays text

Status: implemented

English | [中文](2026-12-22-message-text-stays-text.zh.md)

## Problem

The operator's installation expands what it finds in the messages it is sent. `@` with a path becomes the content of that file, or a listing for a directory; `@` with an agent's name becomes an instruction to start that agent; a message that is a `/command` runs the command. [`dsh-llm-claude-code`](../../../../packages/llm/llm-claude-code/README.md) sends the conversation as message text, and a conversation holds tool results, files, and web pages. A file that merely contained `@` and the path of the operator's sign-in file made the installation open that file and send its content to the model. Absolute, relative, quoted, `~`, and `..` paths all worked. The route's switched-off tools, empty setting sources, and denying permission mode do not prevent it, because the expansion happens before the model is asked and is no tool call.

## Decision

`claudeQueryOptions` puts three fixed settings on every query, and `Config` offers none of them, because they are a security property of the route in the way its switched-off tools are:

- `CLAUDE_CODE_DISABLE_ATTACHMENTS=1` in the environment, applied over the operator's `env`. Every mention reaches the model as it is written.
- `permissions.deny: ['Read(//**)']` in the query's settings. The installation may read no file at all, so a later version that finds another way from message text to a file is refused.
- `--disable-slash-commands`. No message runs one of the installation's commands or skills.

Against a local stand-in for the model API, the environment entry alone stops file, directory, and agent mentions; the deny rule alone stops the file reads and leaves the agent instruction; the flag alone stops neither. The harness tools the route offers stay offered.

## Alternatives considered

**The deny rule alone.** The model still receives an instruction, which the harness never wrote, to start the agent a tool result named.

**`CLAUDE_CODE_DISABLE_FILE_MENTIONS`.** The installation then sends the mentioned paths with a note that tells the model to read them with its file tools. That is text the harness log does not hold, about tools the model does not have.

**Escape `@` in the rendering.** The model would read other bytes than the ones the log records, and an email address, a decorator, or a package name in a file would come back changed in the model's edits.

**Make it a `Config` field.** No composition has a use for the expansion: the harness reads files through its own tools, under its read policy and in its log. A field would only offer the unsafe value.

## Consequences

A path, an agent's name, or a command in a tool result, a file, or the user's own task is text for the model, which then reads the file through the harness's tools if it needs it. A task of the form `@file` no longer carries the file's content on this route.

A program between the route and the installation has to pass all three settings on. One that refuses options it does not know refuses every query, and one that drops the environment entry and the deny rule restores the defect.

## Verification

`packages/llm/llm-claude-code/tests/adapter.spec.ts` asserts the three settings on the query, with an operator `env` that tries to switch the first one back. `packages/llm/llm-claude-code/tests/stand-in-model.e2e.ts` sends a user turn and a tool result that name a fake sign-in file, a file in the working directory, an agent, and a command to the installed program, and asserts on the request that reaches the stand-in model: both texts are there verbatim, no file content, no agent instruction, and one request to the configured model. Without the environment entry the agent instruction arrives; without the entry and the deny rule the file content arrives too.
