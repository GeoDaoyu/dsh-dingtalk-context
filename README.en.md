**English** | [中文](README.md)

# DingTalk context · dsh-dingtalk-context

A "DingTalk context" glyph and its label in the composer tool row.
Clicking it expands the action panel. Expanding the panel does not query group messages; the panel has two zones:

- On the left is the primary **Read context** card with a hint. Choosing it is what queries the DingTalk group `DSH 任务上下文` and lists the latest 20 messages. You can check one or more messages and choose **Add as context**. The session's agent then uses the installed DingTalk plugin to read the full content by message ID and continues with it as context. Single forwards, merged chat records, text, links, and files all appear as candidates.
- On the right is the **Afterwards** rail, where **Send conclusion** and **Clear records** are peers with the same size, colour, line height, and hover/focus feedback. "Send conclusion" sends an instruction to the current session to send this conversation's conclusion to `DSH 任务上下文` through the DingTalk plugin. "Clear records" first opens a confirmation; after you check the irreversible-action acknowledgement and choose **Clear chat history**, it clears only your own chat history in that group. It does not recall messages from the group or affect other members.

The "DingTalk context" trigger opens and closes the panel; Escape or an outside click dismisses it. Nothing stays on screen when it is closed.

The plugin does not send DingTalk messages, and it does not read selected messages in full itself. To show the candidate list and clear history, the Host half queries the fixed group through the `dws` executable installed by the DingTalk plugin. The candidate endpoint is read-only; the clear endpoint requires an owner request, an explicit confirmation body, and a same-origin JSON request. The session's DSH and its DingTalk plugin still do the full reading and sending. The menu, confirmation, result bar, and prompts have Chinese and English versions that follow the interface language.

## Why this plugin

Tasks arrive in DingTalk; the working conversation is already in DSH.
After forwarding the task's messages or chat records to a personal `DSH 任务上下文` group, the old workflow still needed a typed read instruction, or could only take the latest merged record. Now "Read context" lets you pick from the group's recent messages; a single forward counts too, so merging is no longer mandatory.
When the task is done, "Send conclusion" saves retyping the send request, and "Clear records" removes the old records when you want a clean slate. Clearing is optional: if you prefer to keep history, just leave that row alone.

## Prerequisites

Set up two things before using the button.

1. Install, enable, and sign in to the DingTalk plugin (`@deepseek-ai/dsh-dingtalk`) in DSH.
2. Create a private DingTalk group containing only yourself, named `DSH 任务上下文`. Task messages are sent or forwarded there.

If either prerequisite is missing, the candidate list or a later read, send, or clear fails. The candidate list and clear confirmation name the reason, such as missing `dws`, no DingTalk sign-in, or a group that cannot be found.

## Install

Choose this directory in **Plugins → Add plugin**. Once published, this also works:

```bash
dsh plugin --profile web add dsh-dingtalk-context
```

Refresh the page after installing. The glyph and label appear in the composer tool row, to the right of the permission / Plan chips.

## Usage

1. In DingTalk, send or forward the task's messages to the `DSH 任务上下文` group. A merged forward, a single forward, a link, or a file all work.
2. In DSH, choose the task's workspace and start a new session.
3. Click "DingTalk context" in the composer to expand the panel; this does not query the group yet. Choose the "Read context" card on the left, and the plugin then shows the group's latest 20 messages.
4. Check one or more messages and choose "Add as context". The session's agent reads their full content with the DingTalk plugin and continues with it as context.
5. To return the conclusion, click "DingTalk context" to expand the panel and choose "Send conclusion" on the right. The agent sends the conclusion to the group through the DingTalk plugin.
6. To clear old group history, click "DingTalk context" to expand the panel and choose "Clear records" on the right. Review the scope, check the acknowledgement, and choose "Clear chat history". On success, a result bar above the composer says the group chat history was cleared; it stays for about 10 seconds and can be dismissed.

It works in new and existing conversations. None of the three actions passes through the composer, so the draft, references, and attachments stay unchanged. Expanding the panel, opening the candidate list or the clear confirmation, or dismissing them costs no model turn. "Add as context" and "Send conclusion" each send a message and cost one model turn; a click while the agent is working queues the message. "Clear records" calls the clear endpoint directly, uses no model turn, does not clear DSH conversations or anybody else's DingTalk view.

Opening the clear confirmation sends no request. While the clear runs, the panel stays open with a status line and ignores Escape, outside clicks, and repeat clicks. Success closes it and returns to the conversation; a failure stays in place with a reason and a retry control.

## Change the copy

Prompts and interface copy live in `src/client/messages.js`:

- `read.prompt` is the main read instruction, and `read.selected` heads the selected-message list. When sending, the plugin appends each selected message's ID, time, type, and preview.
- `return.prompt` is the send-conclusion instruction.
- `clear.*` names the clear action, its confirmation, failures, and successful result bar. Clearing sends no model prompt.
- `picker.*` names the candidate list states and controls; `kind.*` names message kinds.

`src/client/actions.js` has three action ids: the primary `read`, plus `return` and `clear` as equal peers in the finishing rail. Change the `zh` and `en` versions together: Chinese UI sends the Chinese prompt, English UI sends the English one. The group name and candidate limit come from `GROUP_NAME` and `CANDIDATE_LIMIT` in `src/shared.js`; the matching prompts, confirmation, and picker text derive from those constants. Changing the group name or limit also requires updating the package description, `locale/zh.json`, `locale/en.json`, and both READMEs.

## Behavior and limits

- The Host half serves two exact owner-only endpoints: a read-only candidate list and a POST clear. Both use the `dws` executable installed by the DingTalk plugin, scoped to the `DSH 任务上下文` group. The candidate endpoint returns bounded metadata and previews for the latest 20 messages. The clear endpoint first verifies that the group name resolves uniquely from a complete search, then runs DingTalk's "clear current user's conversation history". It does not expand selected merged chat records, download files, read selected messages in full, or send DingTalk messages. Neither endpoint caches its list or result, and there is no durable local state.
- The "DingTalk context" trigger only opens the panel; it does not read group messages or send a request. Choosing the "Read context" card on the left then requests candidates. The list only shows the fixed `DSH 任务上下文` group, at most 20 messages, with no group picker, search, or paging. Checking one or more and choosing "Add as context" sends one instruction and costs one model turn; the session's DSH then reads the full content with the DingTalk plugin. Reading and sending still go through the current session and the installed DingTalk plugin.
- Each candidate row shows a checkbox, the message time, a colored type tag, and an optional preview. The private group contains only you, so the sender name is not shown. Tag colors follow the DSH theme and distinguish merged chat records, forwards, links, files, images, audio, video, and the other kinds.
- "Send conclusion" sends one instruction immediately after you choose it; it does not open the candidate list.
- "Clear records" uses the same entry style as "Send conclusion", opens a confirmation, and only its primary action clears anything. Clearing deletes only your own view of the chat history in that group; other members are unaffected, it cannot be undone, and messages are not recalled. The Host requires an explicit confirmation request and runs only one clear at a time. It does not clear when the group search is incomplete or more than one exact group name matches.
- Only a successful clear shows the result bar above the composer. It expires after about 10 seconds; closing it does not undo the completed clear. Reading and sending a conclusion are still acknowledged by the model's reply in the conversation, without an extra result bar.
- The candidate list has loading, empty, and failure states. A failure stays in the list with its reason and a retry control. While a prompt is being sent, the menu or list stays open, options are disabled, and a status line is shown. Success closes the panel and returns to the conversation; failure can be retried in place. The clear confirmation, busy, retry, and success-close states follow the same panel rules.
- The menu is split into two zones inside one panel: "Read context" is the large blue primary card on the left, while "Send conclusion" and "Clear records" sit in the "Afterwards" rail on the right with the same weight, size, colour, line height, icon weight, and hover/focus feedback. The panel exists only while open; closing it leaves no persistent rail.
- Present in new and existing conversations; the label collapses to the glyph in a narrow composer.
- Requires DSH 0.4.0-rc.1 or later (0.4.x only).
- Web composer only.
- The DingTalk plugin must remain installed and signed in before it can read group messages, send messages, or clear history again.

## Structure

```
index.js                      Host half: registers the read-only candidate endpoint and owner-confirmed clear endpoint
src/shared.js                 Fixed group name, endpoint paths, candidate limit, and message kinds
src/host/candidates.js        Finds the DingTalk plugin's dws, runs the read-only query, normalizes candidates and failures
src/host/clear.js             Resolves the one exact group, clears the current user's history with dws, and maps failures
src/client/actions.js         Three action ids and the menu hierarchy
src/client/index.jsx          Browser entry: registers slots, dictionaries, and styles
src/client/components/        Action menu, candidate list, clear confirmation, result bar, panel, and glyphs
src/client/report.js          Per-session successful-clear report
src/client/styles/            Trigger, menu, candidate-list, confirmation, and result-bar CSS
src/client/constants.js       Cooldown, panel sizes, and result-bar lifetime
src/client/messages.js        zh / en copy, including prompts
src/client/hooks/             Panel placement hook
src/client/lib/               Candidate handling, prompt assembly, clear-error mapping, placement, and error-text helpers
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
