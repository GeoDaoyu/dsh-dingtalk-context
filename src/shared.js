/** Values shared by the Host routes and the browser UI. */
export const GROUP_NAME = 'DSH 任务上下文'

/** Absolute path registered on the Host; the browser fetches the relative form. */
export const CANDIDATE_PATH = '/dingtalk-context/candidates'
export const CANDIDATE_ROUTE = CANDIDATE_PATH.slice(1)

/** Owner-confirmed, irreversible clearing of the current user's group history. */
export const CLEAR_PATH = '/dingtalk-context/clear'
export const CLEAR_ROUTE = CLEAR_PATH.slice(1)

/** Number of recent group messages offered by the picker. */
export const CANDIDATE_LIMIT = 20

/** Candidate kinds the Host may return and both language dictionaries name. */
export const MESSAGE_KINDS = [
  'merge',
  'forward',
  'text',
  'markdown',
  'link',
  'file',
  'image',
  'audio',
  'video',
  'card',
  'other',
]
