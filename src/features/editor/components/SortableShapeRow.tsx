import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Button, cx, RowsIcon, Surface, Tag, TrashIcon } from '@irshadnazree/just-things-ui'
import type { CSSProperties } from 'react'

import type { ShapeData } from '../constants.ts'
import { darkenColor } from '../geometry.ts'

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/** One sortable layer: a drag handle, a select button, and a delete button as siblings. */
export function SortableShapeRow({
  shape,
  layerNumber,
  isSelected,
  onSelect,
  onRemove,
}: {
  shape: ShapeData
  layerNumber: number
  isSelected: boolean
  onSelect: (id: number) => void
  onRemove: (id: number) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: shape.id,
  })
  const rowStyle = {
    '--dnd-transform': CSS.Transform.toString(transform) ?? 'none',
    '--dnd-transition': transition ?? 'none',
  } as CSSProperties
  const baseSwatchStyle = { '--swatch-color': shape.baseColor } as CSSProperties
  const outlineSwatchStyle = {
    '--swatch-color': darkenColor(shape.baseColor, 0.3, shape.opacity),
  } as CSSProperties

  return (
    <Surface
      padding="sm"
      className={cx('layer-row', isSelected && 'is-selected', isDragging && 'is-dragging')}
      ref={setNodeRef}
      style={rowStyle}
    >
      <button
        type="button"
        className="layer-drag-handle"
        aria-label={`Reorder layer #${layerNumber}`}
        {...attributes}
        {...listeners}
      >
        <RowsIcon size={14} />
      </button>
      <button
        type="button"
        className="layer-select"
        aria-pressed={isSelected}
        onClick={() => onSelect(shape.id)}
      >
        <span className="layer-head">
          <span className="jt-num">#{layerNumber}</span>
          <Tag tone="neutral">{capitalize(shape.type)}</Tag>
        </span>
        <span className="layer-meta">
          <span className="jt-num jt-caption jt-muted">
            {shape.width}×{shape.height}px · {Math.round(shape.opacity * 100)}%
          </span>
          <span className="layer-swatches" aria-hidden="true">
            <span className="layer-swatch" style={baseSwatchStyle} />
            <span className="layer-swatch" style={outlineSwatchStyle} />
          </span>
        </span>
      </button>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        aria-label={`Remove layer #${layerNumber}`}
        onClick={() => onRemove(shape.id)}
      >
        <TrashIcon size={14} />
      </Button>
    </Surface>
  )
}
