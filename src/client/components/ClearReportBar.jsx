import { useEffect } from 'react'
import { CLEAR_REPORT_TTL_MS } from '../constants.js'
import { useClearReport, writeClearReport } from '../report.js'
import { CheckGlyph } from './CheckGlyph.jsx'

/**
 * The dock result for a successful direct clear. It has no model reply, stays
 * with the session that cleared, and expires after a few seconds.
 */
export function ClearReportBar({ t, sessionId }) {
  const report = useClearReport(sessionId)
  const expired = report !== undefined && report.at + CLEAR_REPORT_TTL_MS <= Date.now()

  useEffect(() => {
    if (report === undefined) return undefined
    if (expired) {
      writeClearReport(sessionId, undefined)
      return undefined
    }
    const remaining = report.at + CLEAR_REPORT_TTL_MS - Date.now()
    const timer = setTimeout(() => { writeClearReport(sessionId, undefined) }, remaining)
    return () => { clearTimeout(timer) }
  }, [expired, report, sessionId])

  if (report === undefined || expired) return null

  return (
    <div className="ddc-clear-dock">
      <div className="ddc-clear-bar" role="status">
        <span className="ddc-clear-bar-icon">
          <CheckGlyph />
        </span>
        <span className="ddc-clear-bar-label">{t('clear.success')}</span>
        <span className="ddc-clear-bar-note">{t('clear.successHint')}</span>
        <button
          type="button"
          className="ddc-clear-dismiss"
          onClick={() => { writeClearReport(sessionId, undefined) }}
        >
          {t('clear.dismiss')}
        </button>
      </div>
    </div>
  )
}
