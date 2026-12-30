/* Reading leads the panel; returning and clearing are equal finishing actions. */
export const ACTIONS = [
  { id: 'read', emphasis: 'primary', hint: true, submits: 'prompt' },
  { id: 'return', emphasis: 'peer', submits: 'prompt' },
  { id: 'clear', emphasis: 'peer', submits: 'clear' },
]
