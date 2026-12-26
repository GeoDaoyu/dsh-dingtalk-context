**简体中文** | [English](README.en.md)

# 钉钉上下文 · dsh-dingtalk-context

输入框工具栏里的一个图标和「钉钉上下文」标签。
点一下打开确认，确认后再向当前会话发送这条固定指令：

> 用钉钉插件读取钉钉群「DSH 任务上下文」里最新的合并转发，作为本次任务的上下文；结合当前会话继续。

插件自己不读钉钉。当前会话里的 DSH 会用已安装的钉钉插件去读这个群，再把合并转发作为上下文带回会话。

## 为什么做这个插件

钉钉里领到任务后，把相关聊天记录合并转发到自己的私人群 `DSH 任务上下文`。
以前要在 DSH 里输入一段读取指令；这个按钮省掉这一步。

## 前提

使用前先准备两件事。

1. 在 DSH 的插件页安装、启用并登录钉钉插件 `@deepseek-ai/dsh-dingtalk`。
2. 在钉钉里新建一个只包含自己的群（私人群），群名设为 `DSH 任务上下文`。这个群用来接收要交给 DSH 的任务聊天记录。

这两项缺任何一项，按钮仍然可以发出指令，但当前会话读不到上下文。

## 安装

在 **插件 → 添加插件** 里选择本目录安装。发布后也可以用：

```bash
dsh plugin --profile web add dsh-dingtalk-context
```

装好后刷新页面。图标和「钉钉上下文」标签出现在输入框工具栏左侧，权限 / Plan 芯片右边。

## 用起来

1. 在钉钉里把任务相关的聊天记录合并转发到 `DSH 任务上下文` 群。
2. 在 DSH 里选择任务所属的工作区，新建会话。
3. 点输入框工具栏里的「钉钉上下文」，再在确认里点「发送」。
4. 当前会话里的 DSH 会读取 `DSH 任务上下文` 群最新的合并转发，作为本次任务的上下文继续。

新建会话和已有会话里都能用。打开确认和确认发送都不会经过输入框，正在编辑的草稿、引用和附件保持原样。

## 想改指令原文

改 `src/client/constants.js` 里的 `PROMPT`：

```js
export const PROMPT = '用钉钉插件读取钉钉群「DSH 任务上下文」里最新的合并转发，作为本次任务的上下文；结合当前会话继续。'
```

改读取说法只改 `PROMPT`；换群名要改 `PROMPT`，并同步 tooltip、确认文案、插件元数据和两个 README。

## 行为与限制

- 插件只发送一条文本指令，不直接读取钉钉消息，也不调用 `dws`。真正读取的是当前会话里的 DSH 和钉钉插件。
- 按钮只打开确认；点确认里的「发送」才会发送消息，并花一次模型轮次。取消、Esc 或点空白处会关闭确认。agent 正在跑时，消息排队。
- 群名默认 `DSH 任务上下文`；换群请改 `PROMPT`，并同步其他文案。
- 新建会话和已有会话里都显示；窄输入框里标签收起，只留图标。
- 发送失败时，工具栏里短暂显示错误；错误详情在悬停提示里。
- 需要 DSH 0.3.0-rc.2 及以上（仅 0.3.x）。
- 只在 Web 端的输入框工具栏里出现。

## 结构

```
index.js                Host 半边：空 apply，不注册任何服务
src/client/index.jsx    浏览器入口：注册 slot、语言包和样式
src/client/components/  按钮、确认面板与图标
src/client/styles/      触发按钮和确认面板的 CSS
src/client/constants.js 固定指令、冷却时间与确认面板尺寸
src/client/messages.js  zh / en 文案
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
