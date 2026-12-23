/**
 * dsh-dingtalk-context — browser half.
 *
 * A DingTalk context button in the composer tool row. Clicking it sends one
 * fixed instruction into the current Session through the Session face
 * (`binding.session.prompt` with the `queue` intent), so the agent reads the
 * latest merged chat record from the DingTalk DSH group as task context. The
 * plugin itself never calls dws; the installed DingTalk plugin does the reading.
 *
 * Placement follows the public slot contract only:
 *   - `conversation.input.left`  composer tool row, after the mode chips
 * The button shows in new and existing sessions, and the composer's draft,
 * references, and attachments are untouched.
 */
window.__ModuleLoader__.load({
  id: 'dsh-dingtalk-context',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState } = React

    const NAME = 'dsh-dingtalk-context'
    const NS = 'dingtalkContext'

    /* The exact instruction each click sends. Editing this text changes the
       group name and the request; nothing else in the plugin depends on it. */
    const PROMPT = '用钉钉插件读取钉钉 DSH 群最新的合并转发，作为本次任务的上下文；结合当前会话继续。'

    /* A second click before the first message settles would send twice; the
       session round-trip can be short enough to land inside one double-click. */
    const COOLDOWN_MS = 600

    /* An error stays visible briefly; the next click clears it earlier. */
    const ERROR_MS = 4000

    /** Human text for one Remote failure or thrown error. */
    function failureText(error) {
      if (error !== null && typeof error === 'object') {
        if (typeof error.message === 'string' && error.message !== '') return error.message
        if (typeof error.code === 'string' && error.code !== '') return error.code
      }
      return error === undefined || error === null ? '' : String(error)
    }

    const zh = {
      trigger: '钉钉上下文',
      'trigger.tooltip': '读取钉钉 DSH 群最新的合并转发，作为当前任务的上下文',
      sending: '正在发送…',
      'error.send': '发送失败，请重试',
      'error.session': '当前会话不可用',
    }

    const en = {
      trigger: 'DingTalk context',
      'trigger.tooltip': 'Read the latest merged chat record from the DingTalk DSH group as context',
      sending: 'Sending…',
      'error.send': 'Could not send, please retry',
      'error.session': 'This conversation is unavailable',
    }

    /* -------------------------------------------------------------- styles */

    /* The trigger wears the same 28px height and label typography as the mode
       chips, and the same label collapse point as the git and schedule
       controls. The error copy uses the host error token and only appears
       after a failed send. */
    const STYLES = `
.ddc-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  gap: 4px;
  min-width: 28px;
  height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
}
.ddc-trigger-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
@container (max-width: 460px) {
  .ddc-trigger { padding: 0 6px; }
  .ddc-trigger-label { display: none; }
}
@media (hover: hover) {
  .ddc-trigger:hover { background: var(--dsw-alias-interactive-bg-hover); }
}
.ddc-trigger:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.ddc-trigger[aria-busy='true'] { cursor: progress; }
.ddc-error {
  max-width: 180px;
  overflow: hidden;
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
`

    /* ----------------------------------------------------------- component */

    /** A speech bubble with a downward arrow: bring the group's context in. */
    function ContextGlyph() {
      return h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M2.6 3.4h10.8v7.2H7.6L4.8 13v-2.4H2.6z',
          stroke: 'currentColor',
          'stroke-width': 1.3,
          'stroke-linejoin': 'round',
        }),
        h('path', {
          d: 'M8 4.8v4.4m0 0L6.5 7.7M8 9.2l1.5-1.5',
          stroke: 'currentColor',
          'stroke-width': 1.3,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }))
    }

    function DingtalkContextButton({ t, ctx, sessionId }) {
      const [busy, setBusy] = useState(false)
      const [feedback, setFeedback] = useState(undefined)
      const pending = useRef(false)
      const lastSend = useRef(0)
      const hideTimer = useRef(undefined)

      const clearTimer = () => {
        if (hideTimer.current !== undefined) {
          clearTimeout(hideTimer.current)
          hideTimer.current = undefined
        }
      }

      const showError = (text, detail) => {
        setFeedback({ text, detail })
        clearTimer()
        hideTimer.current = setTimeout(() => {
          hideTimer.current = undefined
          setFeedback(undefined)
        }, ERROR_MS)
      }

      useEffect(() => {
        setFeedback(undefined)
        lastSend.current = 0
        clearTimer()
      }, [sessionId])

      useEffect(() => clearTimer, [])

      const send = () => {
        const now = Date.now()
        if (pending.current || now - lastSend.current < COOLDOWN_MS) return
        const binding = sessionId === undefined ? undefined : ctx.sessions.binding(sessionId)
        if (binding === undefined) {
          showError(t('error.session'))
          return
        }
        clearTimer()
        setFeedback(undefined)
        lastSend.current = now
        pending.current = true
        setBusy(true)
        binding.session.prompt([{ type: 'text', text: PROMPT }], 'queue').then(
          (result) => {
            if (result !== undefined && result.ok === false) {
              lastSend.current = 0
              showError(t('error.send'), failureText(result.error))
            }
          },
          (error) => {
            lastSend.current = 0
            showError(t('error.send'), failureText(error))
          },
        ).finally(() => {
          pending.current = false
          setBusy(false)
        })
      }

      return h(React.Fragment, null,
        h('button', {
          type: 'button',
          className: 'ddc-trigger',
          'aria-label': t('trigger'),
          'aria-busy': busy || undefined,
          title: t('trigger.tooltip'),
          onClick: send,
        },
          h(ContextGlyph),
          h('span', { className: 'ddc-trigger-label' }, busy ? t('sending') : t('trigger'))),
        feedback === undefined ? null : h('span', {
          className: 'ddc-error',
          role: 'alert',
          title: feedback.detail === undefined || feedback.detail === '' ? undefined : feedback.detail,
        }, feedback.text))
    }

    /* --------------------------------------------------------------- plugin */

    function mountStyles() {
      if (typeof document === 'undefined') return () => {}
      const tag = document.createElement('style')
      tag.dataset.plugin = NAME
      tag.dataset.pluginCss = `${NAME}/styles.css`
      tag.textContent = STYLES
      document.head.appendChild(tag)
      return () => { tag.remove() }
    }

    return {
      inject: ['slots', 'locale', 'sessions'],
      apply(ctx) {
        ctx.effect(() => mountStyles(), `${NAME}: styles`)
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), `${NAME}: dictionaries`)

        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'dingtalk-context',
          order: 150,
          locale: NS,
        }, props => h(DingtalkContextButton, { ...props, ctx })))
      },
    }
  },
})
