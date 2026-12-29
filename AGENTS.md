# AGENTS.md

This is a DSH 0.4.x Web plugin. It adds a "DingTalk context" action menu to the composer. Its "Read context" action opens a picker for the newest messages in the DingTalk group `DSH 任务上下文`; picking one or more sends one instruction into the current session, and the session's installed DingTalk plugin reads those messages in full. Its "Send conclusion to DingTalk" action sends one instruction immediately, and the session's DingTalk plugin sends it. The Host half registers one owner-only, read-only candidate route on the Web carrier and locates and runs the `dws` executable installed by the DingTalk plugin; it does not send DingTalk messages, read selected messages in full, download files, or keep durable state. The browser source is split under `src/client`; `scripts/build.mjs` (esbuild, a dev dependency only) bundles it into the single `client.js` the DSH loader serves. Unit tests use node:test.

User-facing behavior and limits live in [README.md](README.md) and [README.en.md](README.en.md). Update both when behavior changes.

## Constraints

- Host half `index.js` injects only `webServer` and registers one exact, authenticated, owner-only read-only route at `CANDIDATE_PATH`. It calls candidate lookup scoped to `GROUP_NAME`; it must not send messages, read selected messages in full, expand merged records, download files, or query any other chat. Candidate responses are bounded metadata and previews with `cache-control: no-store`. It registers no Service, stores no profile state, and may use `dws` only for the read-only candidate query and its `auth status --readonly` diagnostics.
- Browser source entry `src/client/index.jsx` builds to `client.js`, which is loaded by `window.__ModuleLoader__.load` and registers only the public `conversation.input.left` slot. It uses `ctx.slots`, `ctx.locale`, and `ctx.sessions.binding(sessionId).session.prompt(..., 'queue')`; keep prompt sending on that normal session path. Candidate lookup is a same-origin `fetch(CANDIDATE_ROUTE)` with an `AbortController`, no other browser network path.
- Edit `src/client`, never the generated `client.js`. Run `npm run build` after source changes and keep the regenerated bundle with the change.
- The trigger opens an anchored action menu, not a confirmation. It uses the same menu behavior as `dsh-git-commit-push`: keyboard navigation, Tab semantics, Escape returning focus, and outside `pointerdown` dismissal. Do not add focus-based dismissal.
- The action menu has the two actions `read` and `return`. Selecting `read` opens a candidate picker in the same portaled surface and sends nothing yet. The picker is a `role="dialog"` with native checkbox rows and normal Tab traversal, not a second menu; checking one or more rows and activating the confirm button sends one prompt. Selecting `return` sends its instruction immediately. Loading candidates, disposing, and user-selected rows are not prompt submissions. While submitting a prompt, keep the menu or picker open with its `role="status"` line and disable repeatable controls. On success close the panel and restore focus; on failure keep it open with a `role="alert"` error and a retry path. A candidate-list loading failure stays in the picker with its reason and retry; opening the picker must not send a prompt.
- The 600 ms send cooldown belongs to prompt sends only. Opening the picker and retrying candidate listing do not start or consume it.
- Each action id keys its label, hint, and prompt in `src/client/messages.js`. All three keys exist in both `zh` and `en`; the prompt must be read from the dictionary with `t(...)`, not stored in `actions.js`. `read.prompt` is the base instruction and `read.selected` heads the selected-message lines; `src/client/lib/readPrompt.js` composes those lines with localized kind labels. Additional `picker.*` and `kind.*` keys must exist in both languages. Keep both languages equivalent.
- The Host may call `dws` read-only to list recent candidates for the fixed group. The prompts still ask the session to use the installed DingTalk plugin, by selected message IDs, to read full content; they must also instruct that single forwards, merged records, ordinary messages, links, and files are read as they are. The plugin itself must never send DingTalk messages or read the selected messages in full.
- Candidate listing is fixed to the newest 20 messages in `DSH 任务上下文`, with no group picker, search, paging, or file download. Every returned message needs a message ID; merged records, forwards, text, markdown, links, files, images, audio, video, cards, and other messages are candidates and get localized `kind.*` labels. Candidate rows show the checkbox, time, a colored `kind.*` tag, and an optional preview, and do not show the sender because the private group contains only the user. The selected-message lines in the read prompt likewise carry ID, time, type, and preview without the sender. Kind tag colors use only `--dsw-alias-*` tokens so light and dark themes both work. Preserve the completeness flags honestly: a partial dws result is marked partial, not presented as a complete history.
- Keep the entry visible in blank and existing sessions, and never dim it for a missing draft or `aria-disabled` it for missing content. Actions do not read the composer draft; leave the draft, references, and attachments unchanged. Keep the 28px trigger height, the label collapse point, and the host `--dsw-*` tokens.
- `GROUP_NAME`, `CANDIDATE_LIMIT`, `CANDIDATE_PATH`, `CANDIDATE_ROUTE`, and `MESSAGE_KINDS` live in `src/shared.js` and are shared by the Host and browser. Prompts and picker copy derive the group name and limit from those constants. The group name still appears in the package description, both locale files, and both READMEs; changing the group name, limit, or message kinds means updating the shared constant, the package description, both locale files, both READMEs, and the affected tests together.
- Both READMEs state the two prerequisites: the DingTalk plugin (`@deepseek-ai/dsh-dingtalk`) is installed and signed in, and a private DingTalk group named `DSH 任务上下文` exists. Keep that section true if the requirements or group name change.

## Verify

```bash
npm run build
npm test
npm run check
```

`npm run check` runs `node --check` on `index.js` and the generated `client.js`. With the plugin linked into DSH Web, refresh and check both a new and an existing conversation:

- the menu opens with both actions; "Read context" opens the candidate dialog and sends nothing until a selection is confirmed;
- with the real `DSH 任务上下文` group populated, merged forwards and non-merged messages both appear in the newest-20 list; selecting rows sends a prompt containing their IDs and the session's DingTalk plugin reads their full content;
- candidate rows show the checkbox, time, colored kind tag, and optional preview without the sender; check the tag colors in light and dark themes, and confirm the selected-message prompt lines omit the sender too;
- the return action sends its instruction into the queue; the draft, references, and attachments stay unchanged; the label collapses to the glyph in a narrow composer;
- both interface languages, the empty group state, a candidate fetch failure, and a failed prompt send stay retryable in place;
- the picker and action menu close on Escape and outside `pointerdown`, and Escape restores focus to the trigger.

The real candidate and send paths need the DingTalk plugin installed and signed in and the `DSH 任务上下文` group; the real non-empty list needs at least one recent message in that group. `npm test` checks listener registration and owner gating, the dws command shape and failure mapping, candidate normalization, prompt composition, placement, localization completeness, and message-kind labels. When README and source disagree, fix the README.

## Commits

Follow the repo history: Conventional Commits with an English subject (`feat:`, `fix:`, `chore:`). Leave `package.json`'s version alone for ordinary changes. A release bumps `version`, commits `chore: release x.y.z`, and tags `vX.Y.Z`.

## Publishing

Pushing a `vX.Y.Z` tag runs `.github/workflows/publish.yml`: it verifies that the tag matches the package version, builds, runs the tests and checks, confirms the committed bundle is current, and publishes through npm trusted publishing (GitHub OIDC). No npm token or GitHub secret is needed. The npm trusted publisher for `GeoDaoyu/dsh-dingtalk-context` must use workflow filename `publish.yml` and allow direct `npm publish`; a new configuration expires unless its first publish succeeds within two days. To publish an existing tag that predates the workflow, run the workflow manually from `main` and pass the tag as the `tag` input. Do not publish locally with a token.
