/** One localized panel-level alert with an optional bounded detail line. */
export function PanelFailure({ failure, t }) {
  if (failure === undefined) return null
  const text = failure.text ?? (failure.messageKey === undefined ? '' : t(failure.messageKey))
  return (
    <div className="ddc-error" role="alert">
      <span>{text}</span>
      {failure.detail === undefined || failure.detail === ''
        ? null
        : <span className="ddc-error-detail">{failure.detail}</span>}
    </div>
  )
}
