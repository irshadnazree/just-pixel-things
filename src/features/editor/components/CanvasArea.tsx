import {
  ArrowClockwiseIcon,
  Button,
  EmptyState,
  Glass,
  StackIcon,
} from '@irshadnazree/just-things-ui'
import type { CSSProperties, RefObject } from 'react'
import { useEffect } from 'react'

import type { CanvasCursor, ShapeData, SnappingGuide } from '../constants.ts'
import { useViewportSize } from '../use-viewport-size.ts'
import { PixelGridLines } from './PixelGridLines'
import { PixelShapeDisplay } from './PixelShapeDisplay'

export interface CanvasAreaProps {
  viewportContainerRef: RefObject<HTMLDivElement | null>
  zoom: number
  canvasOffset: { x: number; y: number }
  shapes: Array<ShapeData>
  selectedShapeId: number | null
  snappingGuides: Array<SnappingGuide>
  isDraggingShape: boolean
  visualDragPosition: { x: number; y: number } | null
  cursor: CanvasCursor
  onPointerDown: (e: MouseEvent | TouchEvent) => void
  onResetView: () => void
}

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

/** Renders the canvas preview bar, pannable/zoomable stage, shapes, guides, and overlays. */
export function CanvasArea({
  viewportContainerRef,
  zoom,
  canvasOffset,
  shapes,
  selectedShapeId,
  snappingGuides,
  isDraggingShape,
  visualDragPosition,
  cursor,
  onPointerDown,
  onResetView,
}: CanvasAreaProps) {
  const viewportSize = useViewportSize(viewportContainerRef)
  const selectedShape =
    selectedShapeId === null ? undefined : shapes.find((shape) => shape.id === selectedShapeId)

  useEffect(() => {
    const container = viewportContainerRef.current
    if (!container) {
      return
    }

    const handleMouseDown = (e: MouseEvent) => onPointerDown(e)
    const handleTouchStart = (e: TouchEvent) => onPointerDown(e)

    container.addEventListener('mousedown', handleMouseDown)
    // WARNING: passive: false is required so touchstart can call preventDefault and block native scroll/zoom.
    container.addEventListener('touchstart', handleTouchStart, { passive: false })

    return () => {
      container.removeEventListener('mousedown', handleMouseDown)
      container.removeEventListener('touchstart', handleTouchStart)
    }
  }, [viewportContainerRef, onPointerDown])

  let previewTitle = 'Canvas'
  if (selectedShape !== undefined) {
    previewTitle = `Selected: ${capitalize(selectedShape.type)} · ${selectedShape.width}×${selectedShape.height}px`
  } else if (shapes.length > 0) {
    previewTitle = `${shapes.length} ${shapes.length === 1 ? 'shape' : 'shapes'}`
  }

  return (
    <>
      <div className="preview-bar">
        <span className="preview-title">{previewTitle}</span>
        <span className="spacer" />
        <span className="jt-num jt-muted">Zoom: {zoom.toFixed(2)}×</span>
        <Button variant="ghost" size="sm" onClick={onResetView}>
          <ArrowClockwiseIcon size={14} /> Reset view
        </Button>
      </div>

      <div
        className="canvas-viewport"
        role="region"
        aria-label="Pixel canvas"
        data-cursor={cursor}
        ref={viewportContainerRef}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className="canvas-stage"
          style={
            {
              '--canvas-x': `${canvasOffset.x}px`,
              '--canvas-y': `${canvasOffset.y}px`,
            } as CSSProperties
          }
        >
          <PixelGridLines
            zoom={zoom}
            canvasOffset={canvasOffset}
            viewportWidth={viewportSize.width}
            viewportHeight={viewportSize.height}
          />

          {shapes.map((shape) => {
            const displayShape =
              isDraggingShape && selectedShapeId === shape.id && visualDragPosition !== null
                ? { ...shape, position: visualDragPosition }
                : shape

            return (
              <PixelShapeDisplay
                key={shape.id}
                shapeData={displayShape}
                zoom={zoom}
                isSelected={selectedShapeId === shape.id}
              />
            )
          })}

          {snappingGuides.map((guide) => {
            if (guide.type === 'V') {
              return (
                <div
                  key={guide.id}
                  className="canvas-guide"
                  aria-hidden="true"
                  style={
                    {
                      '--guide-left': `${guide.x * zoom}px`,
                      '--guide-top': `${guide.startY * zoom}px`,
                      '--guide-width': '1px',
                      '--guide-height': `${(guide.endY - guide.startY) * zoom}px`,
                    } as CSSProperties
                  }
                />
              )
            }

            return (
              <div
                key={guide.id}
                className="canvas-guide"
                aria-hidden="true"
                style={
                  {
                    '--guide-left': `${guide.startX * zoom}px`,
                    '--guide-top': `${guide.y * zoom}px`,
                    '--guide-width': `${(guide.endX - guide.startX) * zoom}px`,
                    '--guide-height': '1px',
                  } as CSSProperties
                }
              />
            )
          })}
        </div>

        {shapes.length === 0 && (
          <div className="canvas-empty">
            <EmptyState
              icon={<StackIcon size={32} />}
              title="No shapes yet"
              description="Choose a shape and dimensions in the controls panel, then add it to the canvas."
            />
          </div>
        )}

        <Glass level="overlay" className="canvas-hints">
          Click: select · Drag: move · Space+drag: pan · Wheel / pinch: zoom · Double-click: zoom
        </Glass>
      </div>
    </>
  )
}
