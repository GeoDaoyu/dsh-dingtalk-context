/* The exact instruction each confirmation sends. The group name also appears
   in the tooltips and confirmation copy, both READMEs, and the plugin metadata;
   keep them in sync when changing groups. */
export const PROMPT = '用钉钉插件读取钉钉群「DSH 任务上下文」里最新的合并转发，作为本次任务的上下文；结合当前会话继续。'

/* A second accepted send before the first message settles would send twice;
   keep a short cooldown between prompt calls. */
export const COOLDOWN_MS = 600

/* An error stays visible briefly; opening the confirmation clears it. */
export const ERROR_MS = 4000

/* The portaled confirmation keeps a 6px gap to its trigger and a 12px
   viewport margin, like the native composer menus. */
export const CONFIRM_WIDTH = 280
export const CONFIRM_MARGIN = 12
export const CONFIRM_GAP = 6
