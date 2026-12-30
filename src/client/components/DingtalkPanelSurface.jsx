import { createPortal } from 'react-dom'

/**
 * The shared portaled menu surface. The wrapper is what placement measures;
 * the inner panel carries the material and backing layers.
 */
export function DingtalkPanelSurface({
  id, wrapRef, placement, width, panelClassName, role, labelledBy, tabIndex, busy, children,
}) {
  const wrapStyle = {
    left: placement === undefined ? 0 : placement.left,
    top: placement === undefined ? 0 : placement.top,
    width,
    visibility: placement === undefined ? 'hidden' : 'visible',
  }

  return createPortal(
    <div ref={wrapRef} className="ddc-panel-wrap" style={wrapStyle}>
      <div
        id={id}
        className={`ddc-panel${panelClassName === undefined ? '' : ` ${panelClassName}`}`}
        data-menu-material="translucent"
        role={role}
        aria-labelledby={labelledBy}
        aria-busy={busy ? 'true' : undefined}
        tabIndex={tabIndex}
      >
        <div className="ddc-material" aria-hidden="true" />
        <div className="ddc-backing" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body,
  )
}
