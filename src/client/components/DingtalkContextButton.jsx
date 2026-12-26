import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { COOLDOWN_MS, CONFIRM_GAP, CONFIRM_MARGIN, ERROR_MS, PROMPT } from '../constants.js'
import { failureText } from '../lib/errors.js'
import { placeConfirmPanel } from '../lib/placement.js'
import { ConfirmPopover } from './ConfirmPopover.jsx'
import { ContextGlyph } from './ContextGlyph.jsx'

/**
 * The DingTalk context button and its anchored confirmation.
 * @param props - the composer slot props, copy lookup, Client context, and session id.
 */
export function DingtalkContextButton({ t, ctx, sessionId }) {
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(undefined)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [position, setPosition] = useState(undefined)
  const pending = useRef(false)
  const requestRef = useRef(0)
  const lastSend = useRef(0)
  const hideTimer = useRef(undefined)
  const confirmRef = useRef(null)
  const triggerRef = useRef(null)
  const cancelRef = useRef(null)

  const clearTimer = useCallback(() => {
    if (hideTimer.current !== undefined) {
      clearTimeout(hideTimer.current)
      hideTimer.current = undefined
    }
  }, [])

  const showError = useCallback((text, detail) => {
    setFeedback({ text, detail })
    clearTimer()
    hideTimer.current = setTimeout(() => {
      hideTimer.current = undefined
      setFeedback(undefined)
    }, ERROR_MS)
  }, [clearTimer])

  useEffect(() => {
    requestRef.current += 1
    pending.current = false
    setBusy(false)
    setFeedback(undefined)
    setConfirmOpen(false)
    lastSend.current = 0
    clearTimer()
  }, [sessionId, clearTimer])

  useEffect(() => clearTimer, [clearTimer])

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
      if (trigger === null || panel === null) return
      setPosition(placeConfirmPanel(
        trigger.getBoundingClientRect(),
        { width: panel.offsetWidth, height: panel.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
        CONFIRM_GAP,
        CONFIRM_MARGIN,
      ))
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [confirmOpen])

  const dismissConfirm = useCallback(() => {
    setConfirmOpen(false)
    triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!confirmOpen) return undefined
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
      dismissConfirm()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [confirmOpen, dismissConfirm])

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
    const requestId = ++requestRef.current
    setBusy(true)
    binding.session.prompt([{ type: 'text', text: PROMPT }], 'queue').then(
      (result) => {
        if (requestRef.current !== requestId) return
        if (result !== undefined && result.ok === false) {
          lastSend.current = 0
          showError(t('error.send'), failureText(result.error))
        }
      },
      (error) => {
        if (requestRef.current !== requestId) return
        lastSend.current = 0
        showError(t('error.send'), failureText(error))
      },
    ).finally(() => {
      if (requestRef.current !== requestId) return
      pending.current = false
      setBusy(false)
    })
    return true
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

  return (
    <>
      <button
        type="button"
        className="ddc-trigger"
        ref={triggerRef}
        aria-label={t('trigger')}
        aria-haspopup="dialog"
        aria-expanded={confirmOpen ? 'true' : 'false'}
        aria-busy={busy || undefined}
        title={t('trigger.tooltip')}
        onClick={toggleConfirm}
      >
        <ContextGlyph />
        <span className="ddc-trigger-label">
          {busy ? t('sending') : t('trigger')}
        </span>
      </button>
      {confirmOpen ? (
        <ConfirmPopover
          t={t}
          position={position}
          confirmRef={confirmRef}
          cancelRef={cancelRef}
          busy={busy}
          onCancel={dismissConfirm}
          onSend={confirmSend}
        />
      ) : null}
      {feedback === undefined ? null : (
        <span
          className="ddc-error"
          role="alert"
          title={feedback.detail === undefined || feedback.detail === '' ? undefined : feedback.detail}
        >
          {feedback.text}
        </span>
      )}
    </>
  )
}
