import { ACTIONS } from '../actions.js'
import { PANEL_WIDTH } from '../constants.js'
import { ContextGlyph } from './ContextGlyph.jsx'
import { DingtalkPanelSurface } from './DingtalkPanelSurface.jsx'
import { ArrowRightGlyph, ReturnGlyph, TrashGlyph } from './MenuGlyphs.jsx'
import { PanelFailure } from './PanelFailure.jsx'

/**
 * The portaled DingTalk menu: reading is the large primary card and the two
 * finishing actions sit beside it as equal rows. Opening the menu queries
 * nothing; only activating the read card opens (and loads) the candidate list.
 */
export function DingtalkMenuPanel({
  t, wrapRef, placement, busy, feedback, onAction, onKeyDown,
}) {
  const primary = ACTIONS.find(action => action.emphasis === 'primary')
  const finishing = ACTIONS.filter(action => action.emphasis !== 'primary')
  return (
    <DingtalkPanelSurface wrapRef={wrapRef} placement={placement} width={PANEL_WIDTH}>
      <div
        className="ddc-menu"
        role="menu"
        aria-label={t('menu')}
        aria-busy={busy ? 'true' : undefined}
        onKeyDown={onKeyDown}
      >
        <button
          type="button"
          role="menuitem"
          className="ddc-item ddc-read-card"
          aria-haspopup="dialog"
          aria-disabled={busy ? 'true' : undefined}
          onClick={() => { onAction(primary) }}
        >
          <ContextGlyph />
          <span className="ddc-read-copy">
            <span className="ddc-read-label">{t(primary.id)}</span>
            <span className="ddc-read-hint">{t(`${primary.id}.hint`)}</span>
            <span className="ddc-read-meta">
              <span className="ddc-read-meta-dot" />
              {t('picker.window')}
            </span>
          </span>
          <span className="ddc-read-arrow"><ArrowRightGlyph /></span>
        </button>
        <div className="ddc-finish" role="group" aria-label={t('finish')}>
          <div className="ddc-finish-title">{t('finish')}</div>
          {finishing.map(action => (
            <button
              key={action.id}
              type="button"
              role="menuitem"
              className="ddc-item ddc-finish-item"
              aria-haspopup={action.submits === 'prompt' ? undefined : 'dialog'}
              aria-disabled={busy ? 'true' : undefined}
              onClick={() => { onAction(action) }}
            >
              {action.id === 'return' ? <ReturnGlyph /> : <TrashGlyph />}
              <span className="ddc-finish-label">{t(action.id)}</span>
            </button>
          ))}
        </div>
      </div>
      {busy
        ? <div className="ddc-status" role="status">{t('sending')}</div>
        : <PanelFailure failure={feedback} t={t} />}
    </DingtalkPanelSurface>
  )
}
