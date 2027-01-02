import { useId } from 'react'
import { CONFIRM_WIDTH } from '../constants.js'
import { DingtalkPanelSurface } from './DingtalkPanelSurface.jsx'
import { PanelFailure } from './PanelFailure.jsx'

/**
 * The confirmation for the irreversible clear action. Opening it never sends
 * a request; the safe action receives initial focus and only the primary
 * action triggers the clear.
 */
export function DingtalkClearPanel({
  t, panelId, wrapRef, placement, busy, feedback, onCancel, onConfirm,
}) {
  const titleId = useId()
  return (
    <DingtalkPanelSurface
      id={panelId}
      wrapRef={wrapRef}
      placement={placement}
      width={CONFIRM_WIDTH}
      panelClassName="ddc-panel--confirm"
      role="dialog"
      labelledBy={titleId}
      busy={busy}
    >
      <div className="ddc-clear-title" id={titleId}>{t('clear.title')}</div>
      <p className="ddc-clear-body">{t('clear.body')}</p>
      {busy
        ? <div className="ddc-status" role="status">{t('clear.busy')}</div>
        : <PanelFailure failure={feedback} t={t} />}
      <div className="ddc-clear-actions">
        <button
          type="button"
          className="ddc-button ddc-clear-cancel"
          disabled={busy}
          onClick={onCancel}
        >
          {t('clear.cancel')}
        </button>
        <button
          type="button"
          className="ddc-button ddc-button--primary"
          disabled={busy}
          onClick={onConfirm}
        >
          {t('clear.confirm')}
        </button>
      </div>
    </DingtalkPanelSurface>
  )
}
