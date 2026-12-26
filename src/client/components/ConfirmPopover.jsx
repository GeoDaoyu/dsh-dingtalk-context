import { createPortal } from 'react-dom'

/**
 * The anchored confirmation dialog. It is portaled to the document body
 * because the composer is a fixed-position containing block.
 */
export function ConfirmPopover({
  t, position, confirmRef, cancelRef, busy, onCancel, onSend,
}) {
  return createPortal(
    <div
      ref={confirmRef}
      className="ddc-confirm"
      role="dialog"
      aria-label={t('confirm.title')}
      style={position === undefined
        ? { top: -10000, left: -10000 }
        : { top: position.top, left: position.left }}
    >
      <div className="ddc-material" aria-hidden="true" />
      <div className="ddc-backing" aria-hidden="true" />
      <div className="ddc-confirm-title">{t('confirm.title')}</div>
      <p className="ddc-confirm-body">{t('confirm.body')}</p>
      <div className="ddc-confirm-actions">
        <button
          type="button"
          className="ddc-confirm-button ddc-confirm-cancel"
          ref={cancelRef}
          onClick={onCancel}
        >
          {t('confirm.cancel')}
        </button>
        <button
          type="button"
          className="ddc-confirm-button ddc-confirm-send"
          disabled={busy || undefined}
          onClick={onSend}
        >
          {t('confirm.send')}
        </button>
      </div>
    </div>,
    document.body,
  )
}
