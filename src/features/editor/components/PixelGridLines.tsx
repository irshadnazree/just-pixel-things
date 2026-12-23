import type { CSSProperties } from 'react'
import { memo } from 'react'

import { MIN_ZOOM_FOR_PIXEL_GRID } from '../constants.ts'

interface PixelGridLinesProps {
  zoom: number
  canvasOffset: { x: number; y: number }
  viewportWidth: number
  viewportHeight: number
  minZoomThreshold?: number
}

/** Renders the zoom-dependent pixel grid overlay aligned to world coordinates with CSS gradients. */
export const PixelGridLines = memo(function PixelGridLines({
  zoom,
  canvasOffset,
  viewportWidth,
  viewportHeight,
  minZoomThreshold = MIN_ZOOM_FOR_PIXEL_GRID,
}: PixelGridLinesProps) {
  if (!viewportWidth || !viewportHeight || zoom <= 0 || zoom < minZoomThreshold) {
    return null
  }

  const bgOffsetX = ((canvasOffset.x % zoom) + zoom) % zoom
  const bgOffsetY = ((canvasOffset.y % zoom) + zoom) % zoom

  return (
    <div
      className="canvas-grid"
      aria-hidden="true"
      style={
        {
          '--grid-left': `${-canvasOffset.x}px`,
          '--grid-top': `${-canvasOffset.y}px`,
          '--grid-width': `${viewportWidth}px`,
          '--grid-height': `${viewportHeight}px`,
          '--grid-size': `${zoom}px`,
          '--grid-offset-x': `${bgOffsetX}px`,
          '--grid-offset-y': `${bgOffsetY}px`,
        } as CSSProperties
      }
    />
  )
})
