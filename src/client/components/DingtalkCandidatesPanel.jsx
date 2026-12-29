import { useId } from 'react'
import { GROUP_NAME } from '../../shared.js'
import { PICKER_WIDTH } from '../constants.js'
import { formatCandidateTime } from '../lib/candidates.js'
import { DingtalkPanelSurface } from './DingtalkPanelSurface.jsx'

function Failure({ failure, t }) {
  if (failure === undefined) return null
  return (
    <div className="ddc-error" role="alert">
      <span>{t(failure.messageKey)}</span>
      {failure.detail === undefined || failure.detail === ''
        ? null
        : <span className="ddc-error-detail">{failure.detail}</span>}
    </div>
  )
}

/**
 * The anchored candidate dialog: recent messages from the fixed group,
 * multi-selectable, with loading, empty, and failure states in place.
 */
export function DingtalkCandidatesPanel({
  t, wrapRef, placement, busy, candidates, selected, feedback,
  onToggle, onRefresh, onBack, onConfirm,
}) {
  const titleId = useId()
  const status = candidates.status
  const loading = status === 'loading' || status === 'idle'
  const failed = status === 'error'
  const ready = status === 'ready'
  const items = ready ? candidates.items : []
  const count = items.filter(item => selected.has(item.id)).length
  const sending = busy
  const headerDisabled = sending || loading || failed
  const confirmDisabled = sending || !ready || count === 0

  return (
    <DingtalkPanelSurface
      wrapRef={wrapRef}
      placement={placement}
      width={PICKER_WIDTH}
      panelClassName="ddc-panel--picker"
      role="dialog"
      labelledBy={titleId}
      tabIndex={-1}
      busy={sending || loading}
    >
      <div className="ddc-picker-head">
        <div className="ddc-picker-title" id={titleId}>{t('picker.title')}</div>
        <button
          type="button"
          className="ddc-text-button"
          disabled={headerDisabled}
          onClick={onRefresh}
        >
          {t('picker.refresh')}
        </button>
      </div>
      <div className="ddc-picker-meta">
        <span className="ddc-picker-group">{GROUP_NAME}</span>
        <span>{t('picker.window')}</span>
      </div>
      <div className="ddc-candidates">
        {loading
          ? <div className="ddc-status" role="status">{t('picker.loading')}</div>
          : null}
        {failed ? <Failure failure={candidates.error} t={t} /> : null}
        {ready && candidates.partial === true
          ? <div className="ddc-note" role="status">{t('picker.partial')}</div>
          : null}
        {ready && items.length === 0
          ? (
            <div className="ddc-empty">
              <div>{t('picker.empty')}</div>
              <div className="ddc-empty-hint">{t('picker.emptyHint')}</div>
            </div>
          )
          : null}
        {ready ? items.map(item => (
          <label
            key={item.id}
            className="ddc-candidate"
            data-checked={selected.has(item.id) ? '' : undefined}
          >
            <input
              type="checkbox"
              checked={selected.has(item.id)}
              disabled={sending}
              onChange={() => { onToggle(item.id) }}
            />
            <span className="ddc-candidate-body">
              <span className="ddc-candidate-meta">
                <span className="ddc-candidate-sender">
                  {item.sender || t('picker.unknownSender')}
                </span>
                {item.time === ''
                  ? null
                  : (
                    <span className="ddc-candidate-time">
                      {formatCandidateTime(item.time)}
                    </span>
                  )}
                <span className="ddc-candidate-kind">{t(`kind.${item.kind}`)}</span>
              </span>
              {item.preview === ''
                ? null
                : (
                  <span className="ddc-candidate-preview" title={item.preview}>
                    {item.preview}
                  </span>
                )}
            </span>
          </label>
        )) : null}
      </div>
      {sending
        ? <div className="ddc-status" role="status">{t('sending')}</div>
        : <Failure failure={feedback} t={t} />}
      <div className="ddc-picker-footer">
        <button
          type="button"
          className="ddc-button"
          disabled={sending}
          onClick={onBack}
        >
          {t('picker.back')}
        </button>
        {failed
          ? (
            <button
              type="button"
              className="ddc-button ddc-button--primary"
              disabled={sending}
              onClick={onRefresh}
            >
              {t('picker.retry')}
            </button>
          )
          : (
            <button
              type="button"
              className="ddc-button ddc-button--primary"
              disabled={confirmDisabled}
              onClick={onConfirm}
            >
              {count > 0 ? `${t('picker.confirm')} (${count})` : t('picker.confirm')}
            </button>
          )}
      </div>
    </DingtalkPanelSurface>
  )
}
