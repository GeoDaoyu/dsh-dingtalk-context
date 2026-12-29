**English** | [中文](README.md)

# DingTalk context · dsh-dingtalk-context

A "DingTalk context" glyph and its label in the composer tool row.
Clicking it opens a menu with two actions:

- **Read context** opens a candidate list of the latest 20 messages in the DingTalk group `DSH 任务上下文`. You can check one or more messages and choose **Add as context**. The session's agent then uses the installed DingTalk plugin to read the full content by message ID and continues with it as context. Single forwards, merged chat records, text, links, and files all appear as candidates.
- **Send conclusion to DingTalk** sends: Use the DingTalk plugin to send the current conclusion of this conversation to the DingTalk group `DSH 任务上下文`.

The plugin does not send DingTalk messages, and it does not read the selected messages in full itself. To show the candidate list, the Host half makes a read-only call to the `dws` executable installed by the DingTalk plugin and asks the fixed group for recent message metadata and previews. The session's DSH and its DingTalk plugin still do the full reading and sending. The menu, candidate list, and prompts have Chinese and English versions that follow the interface language.

## Why this plugin

Tasks arrive in DingTalk; the working conversation is already in DSH.
After forwarding the task's messages or chat records to a personal `DSH 任务上下文` group, the old workflow still needed a typed read instruction, or could only take the latest merged record. Now "Read context" lets you pick from the group's recent messages; a single forward counts too, so merging is no longer mandatory.
The same menu also has an action that sends the current conclusion back to the group, without retyping a request.

## Prerequisites

Set up two things before using the button.

1. Install, enable, and sign in to the DingTalk plugin (`@deepseek-ai/dsh-dingtalk`) in DSH.
2. Create a private DingTalk group containing only yourself, named `DSH 任务上下文`. Task messages are sent or forwarded there.

If either prerequisite is missing, the candidate list or the later reading and sending cannot complete. The candidate list names the reason, such as missing `dws`, no DingTalk sign-in, or a group that cannot be found.

## Install

Choose this directory in **Plugins → Add plugin**. Once published, this also works:

```bash
dsh plugin --profile web add dsh-dingtalk-context
```

Refresh the page after installing. The glyph and label appear in the composer tool row, to the right of the permission / Plan chips.

## Usage

1. In DingTalk, send or forward the task's messages to the `DSH 任务上下文` group. A merged forward, a single forward, a link, or a file all work.
2. In DSH, choose the task's workspace and start a new session.
3. Click "DingTalk context" in the composer and choose "Read context". The plugin shows the group's latest 20 messages.
4. Check one or more messages and choose "Add as context". The session's agent reads their full content with the DingTalk plugin and continues with it as context.
5. To return the conclusion, click "DingTalk context" again and choose "Send conclusion to DingTalk". The agent sends the conclusion to the group through the DingTalk plugin.

It works in new and existing conversations. Neither action passes through the composer, so the draft, references, and attachments stay unchanged. Opening the candidate list only queries group messages and does not cost a model turn; "Add as context" and "Send conclusion to DingTalk" each send a message and cost one model turn. A click while the agent is working queues the message.

## Change the copy

Prompts and interface copy live in `src/client/messages.js`:

- `read.prompt` is the main read instruction, and `read.selected` heads the selected-message list. When sending, the plugin appends each selected message's ID, time, type, and preview.
- `return.prompt` is the send-conclusion instruction.
- `picker.*` names the candidate list states and controls; `kind.*` names message kinds.

`src/client/actions.js` still keeps only the two action ids (`read` / `return`). Change the `zh` and `en` versions together: Chinese UI sends the Chinese prompt, English UI sends the English one. The group name and candidate limit come from `GROUP_NAME` and `CANDIDATE_LIMIT` in `src/shared.js`; the matching prompt and picker text derive from those constants. Changing the group name or limit also requires updating the package description, `locale/zh.json`, `locale/en.json`, and both READMEs.

## Behavior and limits

- The Host half only serves candidates: it registers an owner-only read-only route through `webServer`, queries the `DSH 任务上下文` group with the `dws` installed by the DingTalk plugin, and returns bounded metadata and previews for the latest 20 messages. It does not expand selected merged chat records, download files, read selected messages in full, or send DingTalk messages.
- "Read context" opens the candidate list first. The list only shows the fixed `DSH 任务上下文` group, at most 20 messages, with no group picker, search, or paging. Checking one or more and choosing "Add as context" sends one instruction and costs one model turn; the session's DSH then reads the full content with the DingTalk plugin. Reading and sending still go through the current session and the installed DingTalk plugin.
- Each candidate row shows a checkbox, the message time, a colored type tag, and an optional preview. The private group contains only you, so the sender name is not shown. Tag colors follow the DSH theme and distinguish merged chat records, forwards, links, files, images, audio, video, and the other kinds.
- "Send conclusion to DingTalk" sends one instruction immediately after you choose it; it does not open the candidate list.
- The candidate list has loading, empty, and failure states. A failure stays in the list with its reason and a retry control. While a prompt is being sent, the menu or list stays open, options are disabled, and a status line is shown. Success closes the panel and returns to the conversation; failure can be retried in place.
- Present in new and existing conversations; the label collapses to the glyph in a narrow composer.
- Requires DSH 0.4.0-rc.1 or later (0.4.x only).
- Web composer only.
- The DingTalk plugin must remain installed and signed in before it can read group messages or send messages again.

## Structure

```
index.js                      Host half: registers the read-only candidate route
src/shared.js                 Fixed group name, route path, candidate limit, and message kinds
src/host/candidates.js        Finds the DingTalk plugin's dws, runs the read-only query, normalizes candidates and failures
src/client/actions.js         The two action ids
src/client/index.jsx          Browser entry: registers the slot, dictionaries, and styles
src/client/components/        Action menu, candidate list, panel, and glyph
src/client/styles/            Trigger, menu, and candidate-list CSS
src/client/constants.js       Cooldown and panel sizes
src/client/messages.js        zh / en copy, including prompts
src/client/hooks/             Panel placement hook
src/client/lib/               Candidate handling, prompt assembly, placement, and error-text helpers
client.js                     Browser bundle generated by scripts/build.mjs; do not edit
scripts/build.mjs             esbuild bundle script
test/                         node:test tests
cordis.patch.yml              Inserts the plugin row
locale/{zh,en}.json           Plugins page title and description
```

## Development

The DSH browser module loader serves one `./client` file, so the source is split under `src/client` (plus the shared modules it imports) and esbuild bundles it into `client.js`. Do not edit `client.js` directly.

```bash
npm install
npm run build     # write client.js
npm run watch     # rebuild when src/client changes
npm test
npm run check     # node --check index.js and client.js
```

A local directory install is a symlink; rebuild and refresh the page after editing browser source. After changing Host code (`index.js` or `src/host`), re-enable the plugin from the Plugins page (disable and enable) or restart DSH so the Host reloads. Reinstall from the Plugins page after changing `package.json` or adding files.

## License

MIT
