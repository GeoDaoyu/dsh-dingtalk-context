**简体中文** | [English](README.en.md)

# 钉钉上下文 · dsh-dingtalk-context

输入框工具栏里的一个图标和「钉钉上下文」标签。
点一下打开菜单，里面有两个动作：

- 「读取上下文」向当前会话发送：用钉钉插件读取钉钉群「DSH 任务上下文」里最新的合并转发，作为本次任务的上下文；结合当前会话继续。
- 「返回当前结论到钉钉群」向当前会话发送：用钉钉插件把当前会话的当前结论发送到钉钉群「DSH 任务上下文」。

插件自己不读钉钉，也不直接调用 `dws`。当前会话里的 DSH 会用已安装的钉钉插件读取或发送，再把结果带回会话。菜单文案和这两条提示词都有中英文两版，跟随界面语言。

## 为什么做这个插件

钉钉里领到任务后，把相关聊天记录合并转发到自己的私人群 `DSH 任务上下文`。
以前要在 DSH 里输入一段读取指令；这个按钮省掉这一步。
任务做完后，想把当前结论发回群里，也要另外描述一次要求；菜单里的「返回当前结论到钉钉群」省掉这一步。

## 前提

使用前先准备两件事。

1. 在 DSH 的插件页安装、启用并登录钉钉插件 `@deepseek-ai/dsh-dingtalk`。
2. 在钉钉里新建一个只包含自己的群（私人群），群名设为 `DSH 任务上下文`。这个群用来接收要交给 DSH 的任务聊天记录。

这两项缺任何一项，菜单仍然可以发出指令，但当前会话里的 DSH 无法完成读取或发送。

## 安装

在 **插件 → 添加插件** 里选择本目录安装。发布后也可以用：

```bash
dsh plugin --profile web add dsh-dingtalk-context
```

装好后刷新页面。图标和「钉钉上下文」标签出现在输入框工具栏左侧，权限 / Plan 芯片右边。

## 用起来

1. 在钉钉里把任务相关的聊天记录合并转发到 `DSH 任务上下文` 群。
2. 在 DSH 里选择任务所属的工作区，新建会话。
3. 点输入框工具栏里的「钉钉上下文」，选「读取上下文」。当前会话里的 DSH 会读取 `DSH 任务上下文` 群最新的合并转发，作为本次任务的上下文继续。
4. 要把当前结论发回群里时，再点「钉钉上下文」，选「返回当前结论到钉钉群」。会话里的 DSH 会通过钉钉插件把结论发送到群里。

新建会话和已有会话里都能用。两个动作都不经过输入框，正在编辑的草稿、引用和附件保持原样。每次动作都会发一条消息，花一次模型轮次；agent 正在跑时消息排队。

## 想改指令原文

改 `src/client/messages.js` 里对应 action 的 `.prompt`。`src/client/actions.js` 只保留两个 action id（`read` / `return`），标签、提示和提示词都由它取键：

```js
'read.prompt': '用钉钉插件读取钉钉群「DSH 任务上下文」里最新的合并转发，作为本次任务的上下文；结合当前会话继续。',
'return.prompt': '用钉钉插件把当前会话的当前结论发送到钉钉群「DSH 任务上下文」。',
```

`zh` 和 `en` 两版一起改，中文界面发中文提示词、英文界面发英文。换群名时两条 prompt 和菜单文案、插件元数据、两个 README 一起同步。

## 行为与限制

- 插件只发送一条文本指令，不直接读取或发送钉钉消息，也不调用 `dws`。真正读取或发送的是当前会话里的 DSH 和钉钉插件。
- 点「钉钉上下文」先打开菜单。选中「读取上下文」或「返回当前结论到钉钉群」就直接发送，没有第二道确认，并花一次模型轮次。提交中菜单显示状态、选项禁用；成功后关闭菜单并回到会话，失败留在菜单里可重试。agent 正在跑时，消息排队。
- 群名默认 `DSH 任务上下文`；换群请改两条 prompt，并同步其他文案。
- 新建会话和已有会话里都显示；窄输入框里标签收起，只留图标。
- 发送失败时，错误留在菜单里并显示详情，可以直接重试。
- 需要 DSH 0.3.0-rc.2 及以上（仅 0.3.x）。
- 只在 Web 端的输入框工具栏里出现。

## 结构

```
index.js                Host 半边：空 apply，不注册任何服务
src/client/index.jsx    浏览器入口：注册 slot、语言包和样式
src/client/actions.js   两个动作 id
src/client/components/  菜单、菜单面板与图标
src/client/styles/      触发按钮和菜单的 CSS
src/client/constants.js 冷却时间与菜单尺寸
src/client/messages.js  zh / en 文案，含菜单和提示词
src/client/hooks/       菜单定位 hook
src/client/lib/         定位与错误文案工具
client.js               由 scripts/build.mjs 生成的浏览器 bundle，不要手改
scripts/build.mjs       esbuild 打包脚本
test/                   node:test 测试
cordis.patch.yml        插入一行插件
locale/{zh,en}.json     插件管理器里的标题和说明
```

## 开发

DSH 的浏览器模块加载器只加载一个 `./client` 文件，所以源码拆在 `src/client`，由 esbuild 打包成 `client.js`。不要直接改 `client.js`。

```bash
npm install
npm run build     # 生成 client.js
npm run watch     # 监听 src/client，改动后重新生成
npm test
npm run check     # node --check index.js 与 client.js
```

本地目录安装是软链接，改完源码重新 `npm run build`，刷新页面即可看到效果。改 `package.json` 或新增文件需要在插件页重新安装。

## License

MIT
