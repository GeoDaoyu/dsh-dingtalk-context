/** Locale dictionaries for the composer button and its confirmation. */
export const messages = {
  zh: {
    trigger: '钉钉上下文',
    'trigger.tooltip': '读取钉钉群「DSH 任务上下文」里最新的合并转发，作为当前任务的上下文（发送前确认）',
    'confirm.title': '发送钉钉上下文？',
    'confirm.body': '读取钉钉群「DSH 任务上下文」里最新的合并转发，并发送到当前会话。',
    'confirm.cancel': '取消',
    'confirm.send': '发送',
    sending: '正在发送…',
    'error.send': '发送失败，请重试',
    'error.session': '当前会话不可用',
  },
  en: {
    trigger: 'DingTalk context',
    'trigger.tooltip': 'Read the latest merged chat record from the DingTalk group DSH 任务上下文 as context (confirm before sending)',
    'confirm.title': 'Send DingTalk context?',
    'confirm.body': 'Read the latest merged chat record from the DingTalk group DSH 任务上下文 and send it to this conversation.',
    'confirm.cancel': 'Cancel',
    'confirm.send': 'Send',
    sending: 'Sending…',
    'error.send': 'Could not send, please retry',
    'error.session': 'This conversation is unavailable',
  },
}
