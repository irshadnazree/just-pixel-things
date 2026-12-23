import type { ShapeData } from './constants.ts'
import { MAX_ZOOM, MIN_ZOOM, SHAPE_TYPES } from './constants.ts'
import type { PersistedWorkspace } from './store.ts'
import { getPersistedWorkspace, useWorkspaceStore } from './store.ts'

/** localStorage key holding the version-1 persisted workspace JSON. */
export const STORAGE_KEY = 'pixel-shape-workspace'
const VERSION = 1
const DEBOUNCE_MS = 400

export type { PersistedWorkspace as WorkspaceState }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isValidShape(shape: unknown): shape is ShapeData {
  if (!isRecord(shape)) {
    return false
  }

  return (
    typeof shape.id === 'number' &&
    typeof shape.type === 'string' &&
    SHAPE_TYPES.some((type) => type === shape.type) &&
    typeof shape.width === 'number' &&
    shape.width > 0 &&
    typeof shape.height === 'number' &&
    shape.height > 0 &&
    typeof shape.baseColor === 'string' &&
    typeof shape.opacity === 'number' &&
    shape.opacity >= 0 &&
    shape.opacity <= 1 &&
    isRecord(shape.position) &&
    typeof shape.position.x === 'number' &&
    typeof shape.position.y === 'number'
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/**
 * Loads the persisted v1 workspace from localStorage.
 * Returns null when storage is empty, corrupt, or has an incompatible version.
 */
export function loadWorkspace(): PersistedWorkspace | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) {
      return null
    }

    const parsed: unknown = JSON.parse(stored)
    if (!isRecord(parsed)) {
      return null
    }
    if (parsed.version !== VERSION) {
      return null
    }
    if (!Array.isArray(parsed.shapes)) {
      return null
    }

    const shapes = parsed.shapes.filter(isValidShape)
    const zoom = typeof parsed.zoom === 'number' ? clamp(parsed.zoom, MIN_ZOOM, MAX_ZOOM) : 10
    const canvasOffset =
      isRecord(parsed.canvasOffset) &&
      typeof parsed.canvasOffset.x === 'number' &&
      typeof parsed.canvasOffset.y === 'number'
        ? { x: parsed.canvasOffset.x, y: parsed.canvasOffset.y }
        : { x: 0, y: 0 }
    const isControlsPanelOpen =
      typeof parsed.isControlsPanelOpen === 'boolean' ? parsed.isControlsPanelOpen : false
    const isShapeListOpen =
      typeof parsed.isShapeListOpen === 'boolean' ? parsed.isShapeListOpen : false

    return {
      version: VERSION,
      shapes,
      zoom,
      canvasOffset,
      isControlsPanelOpen,
      isShapeListOpen,
    }
  } catch (error) {
    console.warn('Failed to load workspace from localStorage', error)
    return null
  }
}

/** Saves a version-1 workspace snapshot to localStorage, clamping zoom into range. */
export function saveWorkspace(state: PersistedWorkspace): void {
  if (typeof window === 'undefined') {
    return
  }

  try {
    const payload: PersistedWorkspace = {
      version: VERSION,
      shapes: state.shapes,
      zoom: clamp(state.zoom, MIN_ZOOM, MAX_ZOOM),
      canvasOffset: state.canvasOffset,
      isControlsPanelOpen: state.isControlsPanelOpen,
      isShapeListOpen: state.isShapeListOpen,
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch (error) {
    console.warn('Failed to save workspace to localStorage', error)
  }
}

/**
 * Hydrates the workspace store from localStorage and subscribes to debounced
 * persistence of shapes, viewport, and persisted panel flags.
 * Returns a cleanup function that cancels pending saves and unsubscribes.
 */
export function initWorkspacePersistence(): () => void {
  const persisted = loadWorkspace()
  if (persisted) {
    useWorkspaceStore.getState().hydrate(persisted)
  }

  let debounceTimer: ReturnType<typeof setTimeout> | null = null

  const unsubscribe = useWorkspaceStore.subscribe((state, prevState) => {
    const shapesChanged = state.shapeState !== prevState.shapeState
    const viewChanged =
      state.zoom !== prevState.zoom || state.canvasOffset !== prevState.canvasOffset
    const uiChanged =
      state.isControlsPanelOpen !== prevState.isControlsPanelOpen ||
      state.isShapeListOpen !== prevState.isShapeListOpen

    if (!shapesChanged && !viewChanged && !uiChanged) {
      return
    }

    if (debounceTimer) {
      clearTimeout(debounceTimer)
    }
    debounceTimer = setTimeout(() => {
      saveWorkspace(getPersistedWorkspace())
    }, DEBOUNCE_MS)
  })

  return () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
    }
    unsubscribe()
  }
}
