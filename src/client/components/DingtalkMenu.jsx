import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { COOLDOWN_MS } from '../constants.js'
import { useDingtalkMenuPlacement } from '../hooks/useDingtalkMenuPlacement.js'
import { failureText } from '../lib/errors.js'
import { ContextGlyph } from './ContextGlyph.jsx'
import { DingtalkMenuPanel } from './DingtalkMenuPanel.jsx'

function menuItems(wrap) {
  return wrap === null ? [] : Array.from(wrap.querySelectorAll('.ddc-item'))
}

/**
 * The DingTalk context glyph and its action menu, rendered from standard
 * Session slot props.
 * @param props - standard Session props, the Client context, and the copy.
 */
export function DingtalkMenu({ t, ctx, sessionId }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(undefined)
  const triggerRef = useRef(null)
  const wrapRef = useRef(null)
  const focusedRef = useRef(false)
  const focusLastRef = useRef(false)
  const pending = useRef(false)
  const requestRef = useRef(0)
  const lastSend = useRef(0)
  const openRef = useRef(false)
  openRef.current = open

  const placement = useDingtalkMenuPlacement(open, triggerRef, wrapRef)

  const close = useCallback((refocus) => {
    openRef.current = false
    setOpen(false)
    focusedRef.current = false
    focusLastRef.current = false
    setFeedback(undefined)
    if (refocus === true && triggerRef.current !== null) triggerRef.current.focus()
  }, [])

  useEffect(() => {
    requestRef.current += 1
    pending.current = false
    lastSend.current = 0
    setBusy(false)
    close(false)
  }, [sessionId, close])

  // Opening focuses the first action, or the last one for ArrowUp.
  useLayoutEffect(() => {
    if (!open || placement === undefined || focusedRef.current) return
    focusedRef.current = true
    const wrap = wrapRef.current
    if (wrap === null) return
    const items = menuItems(wrap)
    const target = focusLastRef.current ? items[items.length - 1] : items[0]
    focusLastRef.current = false
    if (target !== undefined) target.focus()
  }, [open, placement])

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => {
      const target = event.target
      if (triggerRef.current !== null && triggerRef.current.contains(target)) return
      if (wrapRef.current !== null && wrapRef.current.contains(target)) return
      close(false)
    }
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      close(true)
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, close])

  const send = (action) => {
    const now = Date.now()
    if (pending.current || now - lastSend.current < COOLDOWN_MS) return
    const binding = sessionId === undefined ? undefined : ctx.sessions.binding(sessionId)
    if (binding === undefined) {
      setFeedback({ text: t('error.session') })
      return
    }
    lastSend.current = now
    pending.current = true
    const requestId = ++requestRef.current
    setBusy(true)
    setFeedback(undefined)
    binding.session.prompt([{ type: 'text', text: t(`${action.id}.prompt`) }], 'queue').then(
      (result) => {
        if (requestRef.current !== requestId) return
        if (result !== undefined && result.ok === false) {
          lastSend.current = 0
          if (openRef.current) setFeedback({ text: t('error.send'), detail: failureText(result.error) })
          return
        }
        if (openRef.current) close(true)
      },
      (error) => {
        if (requestRef.current !== requestId) return
        lastSend.current = 0
        if (openRef.current) setFeedback({ text: t('error.send'), detail: failureText(error) })
      },
    ).finally(() => {
      if (requestRef.current !== requestId) return
      pending.current = false
      setBusy(false)
    })
  }

  const onPanelKeyDown = (event) => {
    if (event.key === 'Tab') {
      if (event.shiftKey) {
        event.preventDefault()
        close(true)
        return
      }
      /* Native Menu settles the focused row on Tab; Shift+Tab leaves. */
      const focused = document.activeElement
      if (focused !== null && focused.classList.contains('ddc-item')) {
        event.preventDefault()
        if (focused.getAttribute('aria-disabled') === 'true') close(true)
        else focused.click()
        return
      }
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    if (busy) return
    const items = menuItems(wrapRef.current)
    const current = items.indexOf(document.activeElement)
    const delta = event.key === 'ArrowDown' ? 1 : -1
    let next = current
    for (let step = 0; step < items.length; step++) {
      next = (next + delta + items.length) % items.length
      if (items[next].getAttribute('aria-disabled') !== 'true') break
    }
    if (next >= 0 && next < items.length) items[next].focus()
  }

  const toggle = () => {
    if (open) { close(false); return }
    focusLastRef.current = false
    setFeedback(undefined)
    setOpen(true)
  }

  const onTriggerKeyDown = (event) => {
    if (open && event.key === 'Tab') {
      event.preventDefault()
      if (event.shiftKey) {
        close(true)
        return
      }
      const items = menuItems(wrapRef.current)
      if (items.length > 0) items[0].focus()
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const last = event.key === 'ArrowUp'
    if (open) {
      const items = menuItems(wrapRef.current)
      const target = last ? items[items.length - 1] : items[0]
      if (target !== undefined) target.focus()
      return
    }
    focusLastRef.current = last
    setFeedback(undefined)
    setOpen(true)
  }

  const trigger = (
    <button
      ref={triggerRef}
      type="button"
      className="ddc-trigger"
      aria-label={t('trigger')}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-busy={busy || undefined}
      data-open={open ? '' : undefined}
      title={t('trigger.tooltip')}
      onClick={toggle}
      onKeyDown={onTriggerKeyDown}
    >
      <ContextGlyph />
      <span className="ddc-trigger-label">{t('trigger')}</span>
    </button>
  )

  if (!open) return trigger

  return (
    <>
      {trigger}
      <DingtalkMenuPanel
        t={t}
        wrapRef={wrapRef}
        placement={placement}
        busy={busy}
        feedback={feedback}
        onAction={send}
        onKeyDown={onPanelKeyDown}
      />
    </>
  )
}
