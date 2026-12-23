/**
 * Host half of dsh-dingtalk-context.
 *
 * The plugin owns no Host state and registers no service: after its
 * confirmation, the browser half sends one fixed instruction through the
 * Session's own prompt call, so the installed DingTalk plugin can read the
 * DSH 任务上下文 group inside the conversation.
 * No inject keeps the row active in every profile that mounts a Web composer.
 */

/** Nothing to install on the Host; the browser bundle owns the whole feature. */
export function apply() {}
