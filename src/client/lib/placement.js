import { PANEL_GAP, PANEL_MARGIN, PANEL_WIDTH } from '../constants.js'

/** Clamp one coordinate inside the viewport margin, even when the panel is
 *  larger than the space between the two margins. */
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

/**
 * Coordinates for a fixed DingTalk panel anchored to its composer trigger.
 * The panel prefers to open above the trigger; it opens below only when above
 * cannot hold it and below can. Both edges are clamped to the viewport margin.
 *
 * @param {{ left: number, top: number, bottom: number }} trigger
 * @param {number} panelHeight
 * @param {{ width: number, height: number }} viewport
 * @param {number} panelWidth
 */
export function placeDingtalkMenu(trigger, panelHeight, viewport, panelWidth = PANEL_WIDTH) {
  const aboveSpace = trigger.top - PANEL_GAP - PANEL_MARGIN
  const belowSpace = viewport.height - trigger.bottom - PANEL_GAP - PANEL_MARGIN
  const openAbove = aboveSpace >= panelHeight || belowSpace < panelHeight
  const top = openAbove ? trigger.top - PANEL_GAP - panelHeight : trigger.bottom + PANEL_GAP
  return {
    top: clamp(top, PANEL_MARGIN, viewport.height - PANEL_MARGIN - panelHeight),
    left: clamp(trigger.left, PANEL_MARGIN, viewport.width - PANEL_MARGIN - panelWidth),
  }
}
