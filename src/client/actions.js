/* The menu hierarchy follows the task flow: read, send back, then clear. */
export const ACTIONS = [
  { id: 'read', emphasis: 'primary', hint: true, submits: 'prompt' },
  { id: 'return', emphasis: 'secondary', submits: 'prompt' },
  { id: 'clear', emphasis: 'quiet', submits: 'clear' },
]
