**English** | [中文](README.md)

# DingTalk context · dsh-dingtalk-context

A context-injection glyph and its "DingTalk context" label in the composer tool row.
Clicking it opens a confirmation; confirming sends this fixed instruction into the current conversation:

> Use the DingTalk plugin to read the latest merged chat record from the DingTalk group `DSH 任务上下文` as context for this task, then continue the current conversation.

The plugin itself does not read DingTalk. The session's agent uses the installed DingTalk plugin to read that group and bring the merged record back as context.

## Why this plugin

Tasks arrive in DingTalk; the working conversation is already in DSH.
After forwarding the task's chat record to a personal `DSH 任务上下文` group, the old workflow still needed a typed read instruction.
This button replaces that instruction.

## Prerequisites

Set up two things before using the button.

1. Install, enable, and sign in to the DingTalk plugin (`@deepseek-ai/dsh-dingtalk`) in DSH.
2. Create a private DingTalk group containing only yourself, named `DSH 任务上下文`. Task chats are merge-forwarded there.

If either prerequisite is missing, the button can still send the instruction, but the session cannot read the context.

## Install

Choose this directory in **Plugins → Add plugin**. Once published, this also works:

```bash
dsh plugin --profile web add dsh-dingtalk-context
```

Refresh the page after installing. The glyph and label appear in the composer tool row, to the right of the permission / Plan chips.

## Usage

1. In DingTalk, merge-forward the task's chat record to the `DSH 任务上下文` group.
2. In DSH, choose the task's workspace and start a new session.
3. Click "DingTalk context" in the composer, then "Send" in the confirmation.
4. The session's agent reads the latest merged record from the `DSH 任务上下文` group and continues with it as context.

It works in new and existing conversations. Neither the trigger nor the confirmation passes through the composer, so the draft, references, and attachments stay unchanged.

## Change the instruction

Edit `PROMPT` at the top of `client.js`:

```js
const PROMPT = '用钉钉插件读取钉钉群「DSH 任务上下文」里最新的合并转发，作为本次任务的上下文；结合当前会话继续。'
```

Reword the request in this text; changing the group name also requires updating this text, the tooltips, confirmation copy, plugin metadata, and both READMEs.

## Behavior and limits

- The plugin sends one text instruction only. It does not read DingTalk messages or call `dws`; the session's DSH and its DingTalk plugin do the reading.
- The trigger only opens the confirmation; the Send action sends a real message and costs one model turn. Cancel, Escape, or clicking outside closes the confirmation. If the agent is running, the message is queued.
- The group name is `DSH 任务上下文` by default; edit `PROMPT` and the other copy when switching groups.
- Present in new and existing conversations; the label collapses to the glyph in a narrow composer.
- A failed send shows a brief inline error with details in a tooltip.
- Requires DSH 0.3.0-rc.2 or later (0.3.x only).
- Web composer only.

## Structure

```
index.js          Host half: an empty apply, no service or state
client.js         Browser half: registers the glyph and label in conversation.input.left
cordis.patch.yml  Inserts the plugin row
locale/{zh,en}.json  Plugins page title and description
```

## Development

Plain JavaScript, no build step. Syntax check:

```bash
node --check index.js
node --check client.js
```

A local directory install is a symlink; refresh the page after editing `client.js`. Reinstall from the Plugins page after changing `package.json` or adding a file.

## License

MIT
