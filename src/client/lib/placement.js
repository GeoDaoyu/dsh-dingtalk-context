/** Clamp one coordinate inside the viewport margin, even when the panel is
 *  larger than the space between the two margins. */
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

/**
 * Coordinates for a fixed confirmation panel anchored to its composer trigger.
 * The panel prefers to open above the trigger; it opens below only when above
 * cannot hold it and below can. Both edges are clamped to the viewport margin.
 *
 * @param {{ left: number, top: number, bottom: number }} trigger
 * @param {{ width: number, height: number }} panel
 * @param {{ width: number, height: number }} viewport
 * @param {number} gap
 * @param {number} margin
 */
export function placeConfirmPanel(trigger, panel, viewport, gap, margin) {
  const aboveSpace = trigger.top - gap - margin
  const belowSpace = viewport.height - trigger.bottom - gap - margin
  const openAbove = aboveSpace >= panel.height || belowSpace < panel.height
  const top = openAbove ? trigger.top - gap - panel.height : trigger.bottom + gap
  return {
    top: clamp(top, margin, viewport.height - margin - panel.height),
    left: clamp(trigger.left, margin, viewport.width - margin - panel.width),
  }
}
