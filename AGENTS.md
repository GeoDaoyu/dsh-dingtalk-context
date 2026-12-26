# AGENTS.md

This is a DSH 0.3.x Web plugin. It adds a "DingTalk context" button to the composer; clicking it opens a confirmation, and confirming sends a fixed instruction into the current session so the agent reads the latest merged chat record from the DingTalk group DSH 任务上下文 through the installed DingTalk plugin. The Host half is an empty Cordis plugin, with no service or state. The browser source is split under `src/client`; `scripts/build.mjs` (esbuild, a dev dependency only) bundles it into the single `client.js` the DSH loader serves. Unit tests use node:test.

User-facing behavior and limits live in [README.md](README.md) and [README.en.md](README.en.md). Update both when behavior changes.

## Constraints

- Host half `index.js` stays an empty Cordis plugin: no service, no state, no `inject`.
- Browser source entry `src/client/index.jsx` builds to `client.js`, which is loaded by `window.__ModuleLoader__.load` and registers only the public `conversation.input.left` slot. It uses `ctx.slots`, `ctx.locale`, and `ctx.sessions.binding(sessionId).session.prompt(..., 'queue')`; keep sending on that normal session path.
- Edit `src/client`, never the generated `client.js`. Run `npm run build` after source changes and keep the regenerated bundle with the change.
- The trigger opens an anchored confirmation popover and never sends directly. Only its Send action sends; Cancel, Escape, and outside clicks dismiss without sending. Opening the confirmation focuses Cancel.
- Keep the confirmation panel consistent with the git-commit-push and schedule-send composer panels: portal it to `document.body` with fixed positioning, and dismiss only from an outside `pointerdown`, Escape, Cancel, or the trigger toggle. Do not add a focus-based dismissal; mobile Safari moves focus to the composer card when a popover button is tapped.
- The fixed instruction lives in `PROMPT`. It must ask the session to use the DingTalk plugin to read the latest merged chat record from the DSH 任务上下文 group as context. The plugin must not call `dws` or read DingTalk itself; the installed DingTalk plugin does that work inside the conversation.
- Do not hide the entry in a blank session. The button is meant to start a new conversation from a forwarded task as well as continue an existing one.
- Preserve the 600 ms send cooldown, the 28px trigger height, the label collapse point, the composer draft unchanged on send, and the host `--dsw-*` tokens. Keep the inline error feedback and its role/alert behavior.
- An action id is also its translation key. The label, tooltips, and confirmation copy live in the `zh` and `en` dictionaries in `src/client/messages.js`; the Plugins page title and description live in `locale/zh.json` and `locale/en.json`. Keep both languages in sync with the prompt and behavior.
- The group name appears in the prompt, the tooltips, the confirmation copy, plugin metadata, and both READMEs. Changing the group name, or the request text, means changing all of those together. Do not add a second copy of the instruction itself elsewhere.
- Both READMEs state the two prerequisites before usage: the DingTalk plugin (`@deepseek-ai/dsh-dingtalk`) is installed and signed in, and a private DingTalk group named `DSH 任务上下文` exists. Keep that section true if the requirements or group name change.

## Verify

```bash
npm run build
npm test
npm run check
```

`npm run check` runs `node --check` on `index.js` and the generated `client.js`. With the plugin linked into DSH Web, refresh the page and check both a new and an existing conversation: the button appears in the composer row, clicking it opens the confirmation, confirming sends the fixed instruction into the queue, Cancel/Escape/outside clicks close the confirmation without sending, the draft, references and attachments stay unchanged, and being in a narrow composer leaves only the glyph. Check the confirmation on a phone-sized touch viewport as well: tapping Send must send exactly once, and the panel must stay open until the click lands. The real read path needs the DingTalk plugin signed in and a merged chat record in the `DSH 任务上下文` group; when the send fails, check the inline error and its detail tooltip. When README and source disagree, fix the README.

## Commits

Follow the repo history: Conventional Commits with an English subject (`feat:`, `fix:`, `chore:`). Leave `package.json`'s version alone for ordinary changes. A release bumps `version`, commits `chore: release x.y.z`, and tags `vX.Y.Z`.
