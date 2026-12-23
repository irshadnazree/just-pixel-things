import { cx } from '@irshadnazree/just-things-ui'
import type { CSSProperties } from 'react'
import { memo, useEffect, useRef } from 'react'

import type { ShapeData, ShapeType } from '../constants.ts'
import { darkenColor, getCachedMask, isOutlinePixel } from '../geometry.ts'

interface PixelShapeDisplayProps {
  shapeData: ShapeData
  zoom: number
  isSelected: boolean
}

const drawShapeToCanvas = (
  ctx: CanvasRenderingContext2D,
  type: ShapeType,
  width: number,
  height: number,
  baseColor: string,
  opacity: number,
) => {
  const mask = getCachedMask(type, width, height)
  const outlineColor = darkenColor(baseColor, 0.3, opacity)

  ctx.clearRect(0, 0, width, height)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!mask[y]?.[x]) {
        continue
      }

      if (isOutlinePixel(x, y, mask, type, width, height)) {
        ctx.fillStyle = outlineColor
        ctx.fillRect(x, y, 1, 1)
      }
    }
  }
}

/** Renders a shape's outline pixels to a 1× canvas and scales it with CSS for crisp zooming. */
export const PixelShapeDisplay = memo(function PixelShapeDisplay({
  shapeData,
  zoom,
  isSelected,
}: PixelShapeDisplayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { type, width, height, baseColor, opacity, position } = shapeData

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return
    }

    drawShapeToCanvas(ctx, type, width, height, baseColor, opacity)
  }, [type, width, height, baseColor, opacity])

  const shapeStyle = {
    '--shape-x': `${position.x * zoom}px`,
    '--shape-y': `${position.y * zoom}px`,
    '--shape-zoom': String(zoom),
  } as CSSProperties

  return (
    <div className={cx('canvas-shape', isSelected && 'is-selected')} style={shapeStyle}>
      <canvas ref={canvasRef} width={width} height={height} className="canvas-pixel-surface" />
    </div>
  )
})
