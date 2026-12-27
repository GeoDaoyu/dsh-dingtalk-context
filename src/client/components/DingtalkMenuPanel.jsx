import { createPortal } from 'react-dom'
import { ACTIONS } from '../actions.js'
import { PANEL_WIDTH } from '../constants.js'

/**
 * The portaled DingTalk menu: two actions plus their pending or failure state.
 * The panel is rendered at the measured coordinates once placement settles.
 */
export function DingtalkMenuPanel({
  t, wrapRef, placement, busy, feedback, onAction, onKeyDown,
}) {
  const wrapStyle = {
    left: placement === undefined ? 0 : placement.left,
    top: placement === undefined ? 0 : placement.top,
    width: PANEL_WIDTH,
    visibility: placement === undefined ? 'hidden' : 'visible',
  }

  return createPortal(
    <div ref={wrapRef} className="ddc-panel-wrap" style={wrapStyle}>
      <div className="ddc-panel" data-menu-material="translucent">
        <div className="ddc-material" aria-hidden="true" />
        <div className="ddc-backing" aria-hidden="true" />
        <div
          className="ddc-menu"
          role="menu"
          aria-label={t('menu')}
          aria-busy={busy || undefined}
          onKeyDown={onKeyDown}
        >
          {ACTIONS.map(action => (
            <button
              key={action.id}
              type="button"
              role="menuitem"
              className="ddc-item"
              aria-disabled={busy ? 'true' : undefined}
              onClick={() => { onAction(action) }}
            >
              <span className="ddc-item-label">{t(action.id)}</span>
              <span className="ddc-item-hint">{t(`${action.id}.hint`)}</span>
            </button>
          ))}
        </div>
        {busy
          ? <div className="ddc-status" role="status">{t('sending')}</div>
          : feedback === undefined
            ? null
            : (
              <div className="ddc-error" role="alert">
                <span>{feedback.text}</span>
                {feedback.detail === undefined || feedback.detail === ''
                  ? null
                  : <span className="ddc-error-detail">{feedback.detail}</span>}
              </div>
            )}
      </div>
    </div>,
    document.body,
  )
}
