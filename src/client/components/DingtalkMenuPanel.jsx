import { Fragment } from 'react'
import { ACTIONS } from '../actions.js'
import { PANEL_WIDTH } from '../constants.js'
import { ContextGlyph } from './ContextGlyph.jsx'
import { DingtalkPanelSurface } from './DingtalkPanelSurface.jsx'
import { PanelFailure } from './PanelFailure.jsx'

/**
 * The portaled DingTalk menu: reading is the one strong primary row, while
 * sending a conclusion and clearing group history stay quiet beneath it.
 * The panel is rendered at the measured coordinates once placement settles.
 */
export function DingtalkMenuPanel({
  t, wrapRef, placement, busy, feedback, onAction, onKeyDown,
}) {
  return (
    <DingtalkPanelSurface wrapRef={wrapRef} placement={placement} width={PANEL_WIDTH}>
      <div
        className="ddc-menu"
        role="menu"
        aria-label={t('menu')}
        aria-busy={busy ? 'true' : undefined}
        onKeyDown={onKeyDown}
      >
        {ACTIONS.map((action, index) => (
          <Fragment key={action.id}>
            {index === 1
              ? <div className="ddc-menu-divider" role="separator" />
              : null}
            <button
              type="button"
              role="menuitem"
              className="ddc-item"
              data-emphasis={action.emphasis}
              aria-haspopup={action.submits === 'prompt' ? undefined : 'dialog'}
              aria-disabled={busy ? 'true' : undefined}
              onClick={() => { onAction(action) }}
            >
              {action.emphasis === 'primary' ? <ContextGlyph /> : null}
              <span className="ddc-item-copy">
                <span className="ddc-item-label">{t(action.id)}</span>
                {action.hint === true
                  ? <span className="ddc-item-hint">{t(`${action.id}.hint`)}</span>
                  : null}
              </span>
            </button>
          </Fragment>
        ))}
      </div>
      {busy
        ? <div className="ddc-status" role="status">{t('sending')}</div>
        : <PanelFailure failure={feedback} t={t} />}
    </DingtalkPanelSurface>
  )
}
