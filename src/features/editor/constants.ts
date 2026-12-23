/** Screen-space snapping threshold in CSS pixels. */
export const SNAP_THRESHOLD_SCREEN = 4

/** Minimum zoom level at which the pixel grid overlay renders. */
export const MIN_ZOOM_FOR_PIXEL_GRID = 4

/** Supported pixel shape primitives. */
export const SHAPE_TYPES = ['ellipse', 'crescent', 'box'] as const

/** Multiplicative zoom step factor. */
export const ZOOM_FACTOR = 1.1

/** Minimum allowed canvas zoom multiplier. */
export const MIN_ZOOM = 0.5

/** Maximum allowed canvas zoom multiplier. */
export const MAX_ZOOM = 100

/** Maximum delay between clicks to register as a double-click, in milliseconds. */
export const DOUBLE_CLICK_DELAY = 300

/** Pointer movement threshold in pixels before initiating a drag. */
export const DRAG_THRESHOLD = 5

/** Supported shape type literal union. */
export type ShapeType = (typeof SHAPE_TYPES)[number]

/** Canvas viewport cursor state. */
export type CanvasCursor = 'grab' | 'grabbing' | 'move' | 'default'

/** Persisted pixel shape record stored in workspace state and localStorage (v1). */
export interface ShapeData {
  id: number
  type: ShapeType
  width: number
  height: number
  baseColor: string
  opacity: number
  position: { x: number; y: number }
}

/** Discriminated union representing a vertical or horizontal snapping guide in world coordinates. */
export type SnappingGuide =
  | { id: string; type: 'V'; x: number; startY: number; endY: number }
  | { id: string; type: 'H'; y: number; startX: number; endX: number }
