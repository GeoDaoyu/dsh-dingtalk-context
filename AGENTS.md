# AGENTS.md

This is a DSH 0.4.x Web plugin. It adds a "DingTalk context" action menu to the composer. Its two actions send fixed instructions into the current session: read the latest merged chat record from the DingTalk group DSH 任务上下文 as context, or send the conversation's current conclusion to that group. The installed DingTalk plugin does the actual reading and sending. The Host half is an empty Cordis plugin, with no service or state. The browser source is split under `src/client`; `scripts/build.mjs` (esbuild, a dev dependency only) bundles it into the single `client.js` the DSH loader serves. Unit tests use node:test.

User-facing behavior and limits live in [README.md](README.md) and [README.en.md](README.en.md). Update both when behavior changes.

## Constraints

- Host half `index.js` stays an empty Cordis plugin: no service, no state, no `inject`.
- Browser source entry `src/client/index.jsx` builds to `client.js`, which is loaded by `window.__ModuleLoader__.load` and registers only the public `conversation.input.left` slot. It uses `ctx.slots`, `ctx.locale`, and `ctx.sessions.binding(sessionId).session.prompt(..., 'queue')`; keep sending on that normal session path.
- Edit `src/client`, never the generated `client.js`. Run `npm run build` after source changes and keep the regenerated bundle with the change.
- The trigger opens an anchored action menu, not a confirmation. It uses the same menu behavior as `dsh-git-commit-push`: keyboard navigation, Tab semantics, Escape returning focus, and outside `pointerdown` dismissal. Do not add focus-based dismissal.
- The two actions are `read` and `return`. Selecting one immediately sends its instruction; there is no extra confirmation. While submitting, keep the menu open with its `role="status"` line and disable the actions. On success close it and restore focus; on failure keep it open with the error.
- Each action id keys its label, hint, and prompt in `src/client/messages.js`. All three keys exist in both `zh` and `en`; the prompt is read with ``t(`${action.id}.prompt`)``, not stored in `actions.js`. Keep both languages equivalent.
- The plugin must not call `dws` or read or send DingTalk messages itself. The fixed prompts ask the session to use the installed DingTalk plugin against the private group `DSH 任务上下文`.
- Keep the entry visible in blank and existing sessions, and never dim it for a missing draft or `aria-disabled` it for missing content. Actions do not read the composer draft; leave the draft, references, and attachments unchanged. Keep the 600 ms send cooldown, the 28px trigger height, the label collapse point, and the host `--dsw-*` tokens.
- The group name appears in both prompts, the menu tooltip/hints, plugin metadata, and both READMEs. Changing the group name or request wording means updating all of them together.
- Both READMEs state the two prerequisites: the DingTalk plugin (`@deepseek-ai/dsh-dingtalk`) is installed and signed in, and a private DingTalk group named `DSH 任务上下文` exists. Keep that section true if the requirements or group name change.

## Verify

```bash
npm run build
npm test
npm run check
```

`npm run check` runs `node --check` on `index.js` and the generated `client.js`. With the plugin linked into DSH Web, refresh and check both a new and an existing conversation: the menu opens with both actions, each action sends its instruction into the queue, the draft, references and attachments stay unchanged, and the label collapses to the glyph in a narrow composer. Check both interface languages and both menu actions, and verify a failed send stays retryable in the menu. The real read and send paths need the DingTalk plugin signed in and the `DSH 任务上下文` group. `npm test` also checks that every action has a label, hint, and prompt in both languages. When README and source disagree, fix the README.

## Commits

Follow the repo history: Conventional Commits with an English subject (`feat:`, `fix:`, `chore:`). Leave `package.json`'s version alone for ordinary changes. A release bumps `version`, commits `chore: release x.y.z`, and tags `vX.Y.Z`.

## Publishing

Pushing a `vX.Y.Z` tag runs `.github/workflows/publish.yml`: it verifies that the tag matches the package version, builds, runs the tests and checks, confirms the committed bundle is current, and publishes through npm trusted publishing (GitHub OIDC). No npm token or GitHub secret is needed. The npm trusted publisher for `GeoDaoyu/dsh-dingtalk-context` must use workflow filename `publish.yml` and allow direct `npm publish`; a new configuration expires unless its first publish succeeds within two days. To publish an existing tag that predates the workflow, run the workflow manually from `main` and pass the tag as the `tag` input. Do not publish locally with a token.
