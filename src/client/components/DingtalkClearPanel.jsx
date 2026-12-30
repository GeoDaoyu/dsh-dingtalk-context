import { useId } from 'react'
import { CONFIRM_WIDTH } from '../constants.js'
import { DingtalkPanelSurface } from './DingtalkPanelSurface.jsx'
import { PanelFailure } from './PanelFailure.jsx'

/**
 * The confirmation for the irreversible clear action. Opening it never sends
 * a request; the primary action stays unavailable until the acknowledgement
 * is checked, and the safe action receives initial focus.
 */
export function DingtalkClearPanel({
  t, panelId, wrapRef, placement, busy, acknowledged, feedback,
  onAcknowledgedChange, onCancel, onConfirm,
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
      <label className="ddc-clear-ack">
        <input
          type="checkbox"
          checked={acknowledged}
          disabled={busy}
          onChange={(event) => { onAcknowledgedChange(event.target.checked) }}
        />
        <span>{t('clear.ack')}</span>
      </label>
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
          disabled={busy || !acknowledged}
          onClick={onConfirm}
        >
          {t('clear.confirm')}
        </button>
      </div>
    </DingtalkPanelSurface>
  )
}
