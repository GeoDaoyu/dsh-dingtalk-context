import { useLayoutEffect, useState } from 'react'
import { placeDingtalkMenu } from '../lib/placement.js'

/**
 * Keep the portaled DingTalk menu anchored to the trigger while it is open.
 * Returns undefined until the first measurement has completed.
 */
export function useDingtalkMenuPlacement(open, triggerRef, wrapRef) {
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
      ))
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, triggerRef, wrapRef])

  return placement
}
