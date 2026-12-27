/* The exact text each action sends. Change a prompt here to change the
   instruction; the menu copy is keyed by the same action id. */
export const ACTIONS = [
  {
    id: 'read',
    prompt: '用钉钉插件读取钉钉群「DSH 任务上下文」里最新的合并转发，作为本次任务的上下文；结合当前会话继续。',
  },
  {
    id: 'return',
    prompt: '用钉钉插件把当前会话的当前结论发送到钉钉群「DSH 任务上下文」。',
  },
]
