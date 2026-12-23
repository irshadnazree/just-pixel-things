import type { RefObject } from 'react'
import { useEffect, useState } from 'react'

/**
 * Tracks the rendered width and height of the referenced container element.
 */
export const useViewportSize = (containerRef: RefObject<HTMLDivElement | null>) => {
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 })

  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    const updateSize = () => {
      if (containerRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect()
        setViewportSize({ width, height })
      }
    }

    updateSize()
    const resizeObserver = new ResizeObserver(updateSize)
    resizeObserver.observe(containerRef.current)

    return () => resizeObserver.disconnect()
  }, [containerRef])

  return viewportSize
}
