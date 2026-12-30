import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { CANDIDATE_ROUTE, CLEAR_ROUTE } from '../../shared.js'
import { COOLDOWN_MS } from '../constants.js'
import { useDingtalkMenuPlacement } from '../hooks/useDingtalkMenuPlacement.js'
import { candidateErrorKey, normalizeCandidates } from '../lib/candidates.js'
import { clearFailure } from '../lib/clear.js'
import { failureText } from '../lib/errors.js'
import { menuTabAction } from '../lib/menuTab.js'
import { buildReadPrompt } from '../lib/readPrompt.js'
import { writeClearReport } from '../report.js'
import { ContextGlyph } from './ContextGlyph.jsx'
import { DingtalkCandidatesPanel } from './DingtalkCandidatesPanel.jsx'
import { DingtalkClearPanel } from './DingtalkClearPanel.jsx'
import { DingtalkMenuPanel } from './DingtalkMenuPanel.jsx'

const IDLE_CANDIDATES = { status: 'idle', items: [], partial: false, error: undefined }

function menuItems(wrap) {
  return wrap === null ? [] : Array.from(wrap.querySelectorAll('.ddc-item'))
}

function candidateFailure(error) {
  const raw = error?.detail !== undefined
    ? error.detail
    : error?.expected === true
      ? undefined
      : error
  const detail = raw === undefined ? undefined : failureText(raw)
  return {
    messageKey: candidateErrorKey(error?.code),
    detail: detail === '' ? undefined : detail,
  }
}

/**
 * The DingTalk context glyph, its action menu, and the candidate picker,
 * rendered from standard Session slot props.
 * @param props - standard Session props, the Client context, and the copy.
 */
export function DingtalkMenu({ t, ctx, sessionId }) {
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState('actions')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState(undefined)
  const [candidates, setCandidates] = useState(IDLE_CANDIDATES)
  const [selected, setSelected] = useState(() => new Set())
  const [clearAcknowledged, setClearAcknowledged] = useState(false)
  const triggerRef = useRef(null)
  const wrapRef = useRef(null)
  const focusViewRef = useRef(undefined)
  const focusLastRef = useRef(false)
  const pending = useRef(false)
  const requestRef = useRef(0)
  const lastSend = useRef(0)
  const openRef = useRef(false)
  const loadRequestRef = useRef(0)
  const abortRef = useRef(null)
  openRef.current = open

  const placement = useDingtalkMenuPlacement(open, triggerRef, wrapRef, view)

  const close = useCallback((refocus) => {
    loadRequestRef.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    openRef.current = false
    setOpen(false)
    setView('actions')
    setCandidates(IDLE_CANDIDATES)
    setSelected(new Set())
    setClearAcknowledged(false)
    focusViewRef.current = undefined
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

  useEffect(() => () => {
    loadRequestRef.current += 1
    requestRef.current += 1
    abortRef.current?.abort()
  }, [])

  // Moving into a panel view focuses its first usable entry once.
  useLayoutEffect(() => {
    if (!open || placement === undefined || focusViewRef.current === view) return
    focusViewRef.current = view
    const wrap = wrapRef.current
    if (wrap === null) return
    if (view === 'candidates') {
      const dialog = wrap.querySelector('.ddc-panel--picker')
      if (dialog !== null) dialog.focus()
      return
    }
    if (view === 'clear') {
      const cancel = wrap.querySelector('.ddc-clear-cancel')
      if (cancel !== null) cancel.focus()
      return
    }
    const items = menuItems(wrap)
    const target = focusLastRef.current ? items[items.length - 1] : items[0]
    focusLastRef.current = false
    if (target !== undefined) target.focus()
  }, [open, view, placement])

  // A failed clear keeps the dialog open and puts focus back on retry.
  useEffect(() => {
    if (!open || view !== 'clear' || busy || feedback === undefined) return
    const confirm = wrapRef.current?.querySelector('.ddc-button--primary')
    if (confirm instanceof HTMLElement && !confirm.disabled) confirm.focus()
  }, [open, view, busy, feedback])

  useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => {
      if (busy || pending.current) return
      const target = event.target
      if (triggerRef.current !== null && triggerRef.current.contains(target)) return
      if (wrapRef.current !== null && wrapRef.current.contains(target)) return
      close(false)
    }
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      if (busy || pending.current) return
      event.stopPropagation()
      close(true)
    }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, busy, close])

  const sendPrompt = (text) => {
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
    binding.session.prompt([{ type: 'text', text }], 'queue').then(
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

  const loadCandidates = () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const requestId = ++loadRequestRef.current
    setSelected(new Set())
    setFeedback(undefined)
    setCandidates({ status: 'loading', items: [], partial: false, error: undefined })
    fetch(CANDIDATE_ROUTE, {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    }).then(async (response) => {
      let body
      try {
        body = await response.json()
      } catch {
        body = undefined
      }
      if (!response.ok) {
        const error = new Error('candidate request failed')
        error.code = body?.error?.code
        error.detail = body?.error?.detail ?? body?.error?.message
        error.expected = true
        throw error
      }
      if (!Array.isArray(body?.items)) {
        const error = new Error('candidate response is not a list')
        error.code = 'invalid-response'
        error.expected = true
        throw error
      }
      if (loadRequestRef.current !== requestId) return
      setCandidates({
        status: 'ready',
        items: normalizeCandidates(body.items),
        partial: body.partial === true,
        error: undefined,
      })
    }).catch((error) => {
      if (controller.signal.aborted || loadRequestRef.current !== requestId) return
      setCandidates({
        status: 'error',
        items: [],
        partial: false,
        error: candidateFailure(error),
      })
    }).finally(() => {
      if (loadRequestRef.current === requestId) abortRef.current = null
    })
  }

  const openCandidates = () => {
    if (busy || pending.current) return
    setFeedback(undefined)
    setView('candidates')
    loadCandidates()
  }

  const refreshCandidates = () => {
    if (busy || candidates.status === 'loading') return
    loadCandidates()
  }

  const backToActions = () => {
    if (busy) return
    loadRequestRef.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    setCandidates(IDLE_CANDIDATES)
    setSelected(new Set())
    setFeedback(undefined)
    focusLastRef.current = false
    setView('actions')
  }

  const toggleCandidate = (id) => {
    if (busy || candidates.status !== 'ready') return
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const confirmSelection = () => {
    if (busy || pending.current || candidates.status !== 'ready') return
    const items = candidates.items.filter(item => selected.has(item.id))
    if (items.length === 0) return
    sendPrompt(buildReadPrompt(t, items))
  }

  const clearGroup = () => {
    if (busy || pending.current || !clearAcknowledged) return
    pending.current = true
    const requestId = ++requestRef.current
    setBusy(true)
    setFeedback(undefined)
    fetch(CLEAR_ROUTE, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ confirm: true }),
    }).then(async (response) => {
      let body
      try {
        body = await response.json()
      } catch {
        body = undefined
      }
      if (!response.ok) {
        const error = new Error('clear request failed')
        error.code = body?.error?.code
        error.detail = body?.error?.detail ?? body?.error?.message
        error.expected = true
        throw error
      }
      if (body?.ok !== true) {
        const error = new Error('clear response was not confirmed')
        error.code = 'invalid-response'
        error.expected = true
        throw error
      }
      if (requestRef.current !== requestId) return
      writeClearReport(sessionId, { at: Date.now() })
      if (openRef.current) close(true)
    }).catch((error) => {
      if (requestRef.current !== requestId) return
      if (openRef.current) setFeedback(clearFailure(error))
    }).finally(() => {
      if (requestRef.current !== requestId) return
      pending.current = false
      setBusy(false)
    })
  }

  const openClear = () => {
    if (busy || pending.current) return
    setFeedback(undefined)
    setClearAcknowledged(false)
    setView('clear')
  }

  const cancelClear = () => {
    if (busy || pending.current) return
    close(true)
  }

  const onAction = (action) => {
    if (action.id === 'read') {
      openCandidates()
      return
    }
    if (action.id === 'clear') {
      openClear()
      return
    }
    if (busy || pending.current) return
    sendPrompt(t(`${action.id}.prompt`))
  }

  const onPanelKeyDown = (event) => {
    if (event.key === 'Tab') {
      const focused = document.activeElement
      const tab = menuTabAction({
        busy,
        pending: pending.current,
        shiftKey: event.shiftKey,
        inItem: focused !== null && focused.classList.contains('ddc-item'),
        disabled: focused?.getAttribute('aria-disabled') === 'true',
      })
      if (tab === 'hold') {
        event.preventDefault()
        return
      }
      if (tab === 'close') {
        event.preventDefault()
        close(true)
        return
      }
      /* Native Menu settles the focused row on Tab; Shift+Tab leaves. */
      if (tab === 'activate') {
        event.preventDefault()
        focused.click()
        return
      }
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    if (busy || pending.current) return
    const items = menuItems(wrapRef.current)
    const current = items.indexOf(document.activeElement)
    const delta = event.key === 'ArrowDown' ? 1 : -1
    let next = current
    for (let step = 0; step < items.length; step += 1) {
      next = (next + delta + items.length) % items.length
      if (items[next].getAttribute('aria-disabled') !== 'true') break
    }
    if (next >= 0 && next < items.length) items[next].focus()
  }

  const toggle = () => {
    if (open) {
      if (busy || pending.current) return
      close(false)
      return
    }
    focusLastRef.current = false
    setFeedback(undefined)
    setOpen(true)
  }

  const focusOpenPanel = (last) => {
    const wrap = wrapRef.current
    if (wrap === null) return
    if (view === 'candidates') {
      const dialog = wrap.querySelector('.ddc-panel--picker')
      if (dialog !== null) dialog.focus()
      return
    }
    if (view === 'clear') {
      const cancel = wrap.querySelector('.ddc-clear-cancel')
      if (cancel !== null) cancel.focus()
      return
    }
    const items = menuItems(wrap)
    const target = last ? items[items.length - 1] : items[0]
    if (target !== undefined) target.focus()
  }

  const onTriggerKeyDown = (event) => {
    if (busy || pending.current) return
    if (open && event.key === 'Tab') {
      event.preventDefault()
      if (event.shiftKey) {
        close(true)
        return
      }
      focusOpenPanel(false)
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const last = event.key === 'ArrowUp'
    if (open) {
      focusOpenPanel(last)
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
      aria-controls={open ? panelId : undefined}
      aria-busy={busy || candidates.status === 'loading' || undefined}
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
      {view === 'actions'
        ? (
          <DingtalkMenuPanel
            t={t}
            panelId={panelId}
            wrapRef={wrapRef}
            placement={placement}
            busy={busy}
            feedback={feedback}
            onAction={onAction}
            onKeyDown={onPanelKeyDown}
          />
        )
        : view === 'candidates'
          ? (
          <DingtalkCandidatesPanel
            t={t}
            panelId={panelId}
            wrapRef={wrapRef}
            placement={placement}
            busy={busy}
            candidates={candidates}
            selected={selected}
            feedback={feedback}
            onToggle={toggleCandidate}
            onRefresh={refreshCandidates}
            onBack={backToActions}
            onConfirm={confirmSelection}
          />
          )
          : (
            <DingtalkClearPanel
              t={t}
              panelId={panelId}
              wrapRef={wrapRef}
              placement={placement}
              busy={busy}
              acknowledged={clearAcknowledged}
              feedback={feedback}
              onAcknowledgedChange={setClearAcknowledged}
              onCancel={cancelClear}
              onConfirm={clearGroup}
            />
          )}
    </>
  )
}
