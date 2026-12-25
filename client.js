/**
 * dsh-dingtalk-context — browser half.
 *
 * A DingTalk context button in the composer tool row. Clicking it opens a
 * confirmation; confirming sends one fixed instruction into the current
 * Session through the Session face (`binding.session.prompt` with the `queue`
 * intent), so the agent reads the latest merged chat record from the DingTalk
 * group DSH 任务上下文 as task context. The plugin itself never calls dws; the
 * installed DingTalk plugin does the reading.
 *
 * Placement follows the public slot contract only:
 *   - `conversation.input.left`  composer tool row, after the mode chips
 * The confirmation is a fixed panel portaled to the document body, matching
 * the git-commit-push and schedule-send composer panels. It closes on an
 * outside pointerdown, Escape, Cancel, or the trigger toggle; it never closes
 * on a focus change.
 * The button shows in new and existing sessions, and the composer's draft,
 * references, and attachments are untouched.
 */
window.__ModuleLoader__.load({
  id: 'dsh-dingtalk-context',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const h = React.createElement
    const { useEffect, useLayoutEffect, useRef, useState } = React

    const NAME = 'dsh-dingtalk-context'
    const NS = 'dingtalkContext'

    /* The exact instruction each confirmation sends. The group name also
       appears in the tooltips and confirmation copy below, both READMEs, and
       the plugin metadata; keep them in sync when changing groups. */
    const PROMPT = '用钉钉插件读取钉钉群「DSH 任务上下文」里最新的合并转发，作为本次任务的上下文；结合当前会话继续。'

    /* A second accepted send before the first message settles would send
       twice; keep a short cooldown between prompt calls. */
    const COOLDOWN_MS = 600

    /* An error stays visible briefly; opening the confirmation clears it. */
    const ERROR_MS = 4000

    /* The portaled confirmation keeps a 6px gap to its trigger and an 8px
       viewport margin. */
    const CONFIRM_WIDTH = 280
    const CONFIRM_MARGIN = 8
    const CONFIRM_GAP = 6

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
      'trigger.tooltip': '读取钉钉群「DSH 任务上下文」里最新的合并转发，作为当前任务的上下文（发送前确认）',
      'confirm.title': '发送钉钉上下文？',
      'confirm.body': '读取钉钉群「DSH 任务上下文」里最新的合并转发，并发送到当前会话。',
      'confirm.cancel': '取消',
      'confirm.send': '发送',
      sending: '正在发送…',
      'error.send': '发送失败，请重试',
      'error.session': '当前会话不可用',
    }

    const en = {
      trigger: 'DingTalk context',
      'trigger.tooltip': 'Read the latest merged chat record from the DingTalk group DSH 任务上下文 as context (confirm before sending)',
      'confirm.title': 'Send DingTalk context?',
      'confirm.body': 'Read the latest merged chat record from the DingTalk group DSH 任务上下文 and send it to this conversation.',
      'confirm.cancel': 'Cancel',
      'confirm.send': 'Send',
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
.ddc-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.ddc-trigger[aria-busy='true'] { cursor: progress; }
.ddc-confirm {
  position: fixed;
  z-index: 1100;
  isolation: isolate;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: ${CONFIRM_WIDTH}px;
  max-width: calc(100vw - ${CONFIRM_MARGIN * 2}px);
  padding: 12px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  --dsw-elevation-stroke-color: transparent;
  border-radius: var(--dsw-radius-lg);
  box-shadow: var(--dsw-elevation-prominent);
  color: var(--dsw-alias-label-primary);
  font-family: inherit;
  font-size: 12px;
  line-height: 18px;
  text-align: start;
}
/* Same layers as the host menu surface and the sibling composer panels: the
   material paints the translucent fill, and the opaque backing keeps chat text
   from showing through on touch devices. */
.ddc-material,
.ddc-backing {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
}
.ddc-material {
  z-index: -1;
  background: var(--dsw-menu-surface-fill);
  backdrop-filter: var(--dsw-menu-backdrop-filter);
}
.ddc-backing {
  z-index: -2;
  display: none;
  background: var(--dsw-alias-bg-base);
}
@media (hover: none), (pointer: coarse) {
  .ddc-backing { display: block; }
}
.ddc-confirm-title {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
}
.ddc-confirm-body {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.ddc-confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}
.ddc-confirm-button {
  box-sizing: border-box;
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--dsw-radius-sm);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  cursor: pointer;
}
.ddc-confirm-cancel {
  background: transparent;
  color: var(--dsw-alias-label-secondary);
}
.ddc-confirm-send {
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
}
@media (hover: hover) {
  .ddc-confirm-cancel:hover { background: var(--dsw-alias-interactive-bg-hover); }
  .ddc-confirm-send:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
}
.ddc-confirm-button:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.ddc-confirm-button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}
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

    /** The host's context-injection glyph, at the toolbar's stroke weight. */
    function ContextGlyph() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 16,
        height: 16,
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 1.3,
        'aria-hidden': 'true',
      },
        h('path', {
          d: 'M5 2.5H3.5C3.23478 2.5 2.98043 2.60536 2.79289 2.79289C2.60536 2.98043 2.5 3.23478 2.5 3.5V13.5C2.5 13.7652 2.60536 14.0196 2.79289 14.2071C2.98043 14.3946 3.23478 14.5 3.5 14.5H12.5C12.7652 14.5 13.0196 14.3946 13.2071 14.2071C13.3946 14.0196 13.5 13.7652 13.5 13.5V3.5C13.5 3.23478 13.3946 2.98043 13.2071 2.79289C13.0196 2.60536 12.7652 2.5 12.5 2.5H11',
        }),
        h('path', { d: 'M8 0.5V7.5' }),
        h('path', { d: 'M5.5 5L8 7.5L10.5 5' }),
        h('path', { d: 'M5.5 11H10.5' }))
    }

    function DingtalkContextButton({ t, ctx, sessionId }) {
      const [busy, setBusy] = useState(false)
      const [feedback, setFeedback] = useState(undefined)
      const [confirmOpen, setConfirmOpen] = useState(false)
      const [position, setPosition] = useState(undefined)
      const pending = useRef(false)
      const lastSend = useRef(0)
      const hideTimer = useRef(undefined)
      const confirmRef = useRef(undefined)
      const triggerRef = useRef(undefined)
      const cancelRef = useRef(undefined)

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
        setConfirmOpen(false)
        lastSend.current = 0
        clearTimer()
      }, [sessionId])

      useEffect(() => clearTimer, [])

      // Place the portaled panel against the trigger on every viewport move.
      // It prefers opening above the composer trigger and falls below only
      // when above cannot hold it and below can.
      useLayoutEffect(() => {
        if (!confirmOpen) {
          setPosition(undefined)
          return undefined
        }
        const place = () => {
          const trigger = triggerRef.current
          const panel = confirmRef.current
          if (!trigger || !panel) return
          const rect = trigger.getBoundingClientRect()
          const width = panel.offsetWidth
          const height = panel.offsetHeight
          const above = rect.top - CONFIRM_GAP - CONFIRM_MARGIN
          const below = window.innerHeight - rect.bottom - CONFIRM_GAP - CONFIRM_MARGIN
          const openAbove = above >= height || below < height
          const top = openAbove ? rect.top - CONFIRM_GAP - height : rect.bottom + CONFIRM_GAP
          setPosition({
            top: Math.min(
              Math.max(top, CONFIRM_MARGIN),
              Math.max(CONFIRM_MARGIN, window.innerHeight - CONFIRM_MARGIN - height),
            ),
            left: Math.min(
              Math.max(rect.left, CONFIRM_MARGIN),
              Math.max(CONFIRM_MARGIN, window.innerWidth - CONFIRM_MARGIN - width),
            ),
          })
        }
        place()
        window.addEventListener('resize', place)
        window.addEventListener('scroll', place, true)
        return () => {
          window.removeEventListener('resize', place)
          window.removeEventListener('scroll', place, true)
        }
      }, [confirmOpen])

      useEffect(() => {
        if (!confirmOpen) return
        cancelRef.current?.focus()
        const onPointerDown = (event) => {
          const target = event.target
          if (target instanceof Node
            && (triggerRef.current?.contains(target) || confirmRef.current?.contains(target))) return
          setConfirmOpen(false)
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          setConfirmOpen(false)
          triggerRef.current?.focus()
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [confirmOpen])

      const send = () => {
        const now = Date.now()
        if (pending.current || now - lastSend.current < COOLDOWN_MS) return false
        const binding = sessionId === undefined ? undefined : ctx.sessions.binding(sessionId)
        if (binding === undefined) {
          showError(t('error.session'))
          return false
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
        return true
      }

      const dismissConfirm = () => {
        setConfirmOpen(false)
        triggerRef.current?.focus()
      }

      const openConfirm = () => {
        clearTimer()
        setFeedback(undefined)
        setConfirmOpen(true)
      }

      const toggleConfirm = () => {
        if (confirmOpen) {
          setConfirmOpen(false)
          return
        }
        openConfirm()
      }

      const confirmSend = () => {
        if (!send()) return
        dismissConfirm()
      }

      return h(React.Fragment, null,
        h('button', {
          type: 'button',
          className: 'ddc-trigger',
          ref: triggerRef,
          'aria-label': t('trigger'),
          'aria-haspopup': 'dialog',
          'aria-expanded': confirmOpen ? 'true' : 'false',
          'aria-busy': busy || undefined,
          title: t('trigger.tooltip'),
          onClick: toggleConfirm,
        },
          h(ContextGlyph),
          h('span', { className: 'ddc-trigger-label' }, busy ? t('sending') : t('trigger'))),
        confirmOpen ? createPortal(h('div', {
          ref: confirmRef,
          className: 'ddc-confirm',
          role: 'dialog',
          'aria-label': t('confirm.title'),
          style: position === undefined
            ? { top: -10000, left: -10000 }
            : { top: position.top, left: position.left },
        },
          h('div', { className: 'ddc-material', 'aria-hidden': 'true' }),
          h('div', { className: 'ddc-backing', 'aria-hidden': 'true' }),
          h('div', { className: 'ddc-confirm-title' }, t('confirm.title')),
          h('p', { className: 'ddc-confirm-body' }, t('confirm.body')),
          h('div', { className: 'ddc-confirm-actions' },
            h('button', {
              type: 'button',
              className: 'ddc-confirm-button ddc-confirm-cancel',
              ref: cancelRef,
              onClick: dismissConfirm,
            }, t('confirm.cancel')),
            h('button', {
              type: 'button',
              className: 'ddc-confirm-button ddc-confirm-send',
              disabled: busy || undefined,
              onClick: confirmSend,
            }, t('confirm.send')))), document.body) : null,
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
