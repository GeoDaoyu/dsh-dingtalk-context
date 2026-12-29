import { useLayoutEffect, useState } from 'react'
import { PANEL_WIDTH } from '../constants.js'
import { placeDingtalkMenu } from '../lib/placement.js'

/**
 * Keep the portaled DingTalk menu anchored to the trigger while it is open.
 * Measures the panel's current size, follows content and viewport changes,
 * and returns undefined until the first measurement has completed.
 *
 * @param open - whether the panel is mounted
 * @param triggerRef - the composer trigger
 * @param wrapRef - the portaled panel wrapper
 * @param layoutKey - changes when a different panel layout is mounted
 */
export function useDingtalkMenuPlacement(open, triggerRef, wrapRef, layoutKey) {
  const [placement, setPlacement] = useState(undefined)

  useLayoutEffect(() => {
    if (!open) {
      setPlacement(undefined)
      return undefined
    }
    const place = () => {
      const trigger = triggerRef.current
      if (trigger === null) return
      const wrap = wrapRef.current
      setPlacement(placeDingtalkMenu(
        trigger.getBoundingClientRect(),
        wrap === null ? 0 : wrap.offsetHeight,
        { width: window.innerWidth, height: window.innerHeight },
        wrap === null ? PANEL_WIDTH : wrap.offsetWidth,
      ))
    }
    place()
    const wrap = wrapRef.current
    const observer = typeof ResizeObserver === 'function' && wrap !== null
      ? new ResizeObserver(place)
      : undefined
    if (observer !== undefined && wrap !== null) observer.observe(wrap)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, triggerRef, wrapRef, layoutKey])

  return placement
}
