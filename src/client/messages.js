/** Locale dictionaries for the composer menu and its actions. */
export const messages = {
  zh: {
    trigger: '钉钉上下文',
    'trigger.tooltip': '选一个动作：读取上下文，或返回当前结论到钉钉群',
    menu: '钉钉动作',
    read: '读取上下文',
    'read.hint': '读取群里最新的合并转发，作为当前任务上下文',
    return: '返回当前结论到钉钉群',
    'return.hint': '把当前会话的结论发送到「DSH 任务上下文」群',
    sending: '正在发送…',
    'error.send': '发送失败，请重试',
    'error.session': '当前会话不可用',
  },
  en: {
    trigger: 'DingTalk context',
    'trigger.tooltip': 'Pick an action: read context or send the current conclusion to DingTalk',
    menu: 'DingTalk actions',
    read: 'Read context',
    'read.hint': 'Read the latest merged chat record from DSH 任务上下文 as context',
    return: 'Send conclusion to DingTalk',
    'return.hint': 'Send the current conclusion of this conversation to the DSH 任务上下文 group',
    sending: 'Sending…',
    'error.send': 'Could not send, please retry',
    'error.session': 'This conversation is unavailable',
  },
}
