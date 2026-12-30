import { useCallback, useSyncExternalStore } from 'react'

/**
 * A successful direct clear has no model reply, so the dock reports it above
 * the composer. Reports are in-memory and belong to the session that cleared.
 */
const reportBySession = new Map()
const reportListeners = new Set()

function notifyReport() {
  for (const listener of [...reportListeners]) {
    try {
      listener()
    } catch (_error) {
      /* One subscriber's failure must not skip the others. */
    }
  }
}

export function readClearReport(sessionId) {
  return sessionId === undefined ? undefined : reportBySession.get(sessionId)
}

export function writeClearReport(sessionId, report) {
  if (sessionId === undefined) return
  if (report === undefined) {
    if (!reportBySession.has(sessionId)) return
    reportBySession.delete(sessionId)
  } else {
    reportBySession.set(sessionId, report)
  }
  notifyReport()
}

/** Subscribe one component to this session's latest clear report. */
export function useClearReport(sessionId) {
  const subscribe = useCallback(listener => {
    reportListeners.add(listener)
    return () => { reportListeners.delete(listener) }
  }, [])
  const snapshot = useCallback(() => readClearReport(sessionId), [sessionId])
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}
