import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'

import type { ShapeData, ShapeType } from './constants.ts'
import { MAX_ZOOM, MIN_ZOOM } from './constants.ts'
import { normalizeHexColor } from './geometry.ts'

interface NormalizedShapes {
  ids: Array<number>
  entities: Record<number, ShapeData>
}

interface WorkspaceState {
  shapeState: NormalizedShapes
  selectedShapeId: number | null
  currentShapeType: ShapeType
  formWidth: number | null
  formHeight: number | null
  formBaseColor: string
  formOpacity: number
  zoom: number
  canvasOffset: { x: number; y: number }
  isControlsPanelOpen: boolean
  isShapeListOpen: boolean
  settingsOpen: boolean
}

interface WorkspaceActions {
  addShape: (position: { x: number; y: number }) => boolean
  updateSelectedShape: () => boolean
  removeShape: (id: number) => void
  moveShape: (id: number, position: { x: number; y: number }) => void
  moveShapeLayer: (shapeId: number, direction: string) => void
  reorderShapes: (fromIndex: number, toIndex: number) => void
  setSelectedShapeId: (id: number | null) => void
  resetFormToDefaults: () => void
  setCurrentShapeType: (type: ShapeType) => void
  setFormWidth: (width: number | null) => void
  setFormHeight: (height: number | null) => void
  setFormBaseColor: (color: string) => void
  setFormOpacity: (opacity: number) => void
  setZoom: (zoom: number) => void
  setCanvasOffset: (offset: { x: number; y: number }) => void
  updateView: (zoom: number, offset: { x: number; y: number }) => void
  resetView: (viewportWidth: number, viewportHeight: number) => void
  setControlsPanelOpen: (open: boolean) => void
  setShapeListOpen: (open: boolean) => void
  toggleControlsPanel: () => void
  toggleShapeList: () => void
  setSettingsOpen: (open: boolean) => void
  hydrate: (data: Partial<PersistedWorkspace>) => void
}

/** Version-1 persisted workspace payload stored in localStorage. */
export interface PersistedWorkspace {
  version: number
  shapes: Array<ShapeData>
  zoom: number
  canvasOffset: { x: number; y: number }
  isControlsPanelOpen: boolean
  isShapeListOpen: boolean
}

function normalizeShapes(shapes: Array<ShapeData>): NormalizedShapes {
  const ids: Array<number> = []
  const entities: Record<number, ShapeData> = {}

  for (const shape of shapes) {
    ids.push(shape.id)
    entities[shape.id] = shape
  }

  return { ids, entities }
}

function denormalizeShapes(state: NormalizedShapes): Array<ShapeData> {
  const shapes: Array<ShapeData> = []

  for (const id of state.ids) {
    const shape = state.entities[id]
    if (shape !== undefined) {
      shapes.push(shape)
    }
  }

  return shapes
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

const DEFAULT_STATE: WorkspaceState = {
  shapeState: { ids: [], entities: {} },
  selectedShapeId: null,
  currentShapeType: 'ellipse',
  formWidth: 10,
  formHeight: 10,
  formBaseColor: '#007BFF',
  formOpacity: 1,
  zoom: 10,
  canvasOffset: { x: 0, y: 0 },
  isControlsPanelOpen: false,
  isShapeListOpen: false,
  settingsOpen: false,
}

/** Editor workspace store with normalized shapes, form state, viewport, and v1 persistence support. */
export const useWorkspaceStore = create<WorkspaceState & WorkspaceActions>()(
  subscribeWithSelector((set, get) => ({
    ...DEFAULT_STATE,

    addShape: (position) => {
      const state = get()
      const { formWidth, formHeight, formBaseColor, formOpacity, currentShapeType } = state

      if (formWidth === null || formWidth <= 0 || formHeight === null || formHeight <= 0) {
        return false
      }

      const maxId = state.shapeState.ids.reduce((max, id) => Math.max(max, id), 0)
      const newShapeId = Math.max(Date.now(), maxId + 1)
      const newShape: ShapeData = {
        id: newShapeId,
        type: currentShapeType,
        width: formWidth,
        height: formHeight,
        baseColor: normalizeHexColor(formBaseColor),
        opacity: formOpacity,
        position: { x: Math.round(position.x), y: Math.round(position.y) },
      }

      set((current) => ({
        shapeState: {
          ids: [...current.shapeState.ids, newShapeId],
          entities: { ...current.shapeState.entities, [newShapeId]: newShape },
        },
        selectedShapeId: null,
        currentShapeType: 'ellipse',
        formWidth: 10,
        formHeight: 10,
        formBaseColor: '#007BFF',
        formOpacity: 1,
      }))

      return true
    },

    updateSelectedShape: () => {
      const { selectedShapeId, formWidth, formHeight, formBaseColor, formOpacity } = get()

      if (!selectedShapeId) {
        return false
      }
      if (formWidth === null || formWidth <= 0 || formHeight === null || formHeight <= 0) {
        return false
      }

      set((state) => {
        const existingShape = state.shapeState.entities[selectedShapeId]
        if (!existingShape) {
          return state
        }

        return {
          shapeState: {
            ...state.shapeState,
            entities: {
              ...state.shapeState.entities,
              [selectedShapeId]: {
                ...existingShape,
                width: formWidth,
                height: formHeight,
                baseColor: normalizeHexColor(formBaseColor),
                opacity: formOpacity,
              },
            },
          },
          selectedShapeId: null,
          currentShapeType: 'ellipse',
          formWidth: 10,
          formHeight: 10,
          formBaseColor: '#007BFF',
          formOpacity: 1,
        }
      })

      return true
    },

    removeShape: (id) => {
      set((state) => {
        const remainingEntities = { ...state.shapeState.entities }
        delete remainingEntities[id]
        const newIds = state.shapeState.ids.filter((shapeId) => shapeId !== id)
        if (state.selectedShapeId !== id) {
          return {
            shapeState: {
              ids: newIds,
              entities: remainingEntities,
            },
          }
        }

        const newSelectedId = newIds.length > 0 ? newIds[0] : null
        const fallbackShape = newSelectedId !== null ? remainingEntities[newSelectedId] : undefined

        if (fallbackShape !== undefined) {
          return {
            shapeState: {
              ids: newIds,
              entities: remainingEntities,
            },
            selectedShapeId: newSelectedId,
            currentShapeType: fallbackShape.type,
            formWidth: fallbackShape.width,
            formHeight: fallbackShape.height,
            formBaseColor: fallbackShape.baseColor,
            formOpacity: fallbackShape.opacity,
          }
        }

        return {
          shapeState: {
            ids: newIds,
            entities: remainingEntities,
          },
          selectedShapeId: null,
          currentShapeType: 'ellipse',
          formWidth: 10,
          formHeight: 10,
          formBaseColor: '#007BFF',
          formOpacity: 1,
        }
      })
    },

    moveShape: (id, position) => {
      set((state) => {
        const existingShape = state.shapeState.entities[id]
        if (!existingShape) {
          return state
        }

        return {
          shapeState: {
            ...state.shapeState,
            entities: {
              ...state.shapeState.entities,
              [id]: { ...existingShape, position },
            },
          },
        }
      })
    },

    moveShapeLayer: (shapeId, direction) => {
      set((state) => {
        const currentIndex = state.shapeState.ids.indexOf(shapeId)
        if (currentIndex === -1) {
          return state
        }

        const newIds = [...state.shapeState.ids]
        newIds.splice(currentIndex, 1)

        switch (direction) {
          case 'toFront':
            newIds.push(shapeId)
            break
          case 'toBack':
            newIds.unshift(shapeId)
            break
          case 'forward':
            newIds.splice(Math.min(newIds.length, currentIndex + 1), 0, shapeId)
            break
          case 'backward':
            newIds.splice(Math.max(0, currentIndex - 1), 0, shapeId)
            break
          default:
            newIds.splice(currentIndex, 0, shapeId)
        }

        return {
          shapeState: { ...state.shapeState, ids: newIds },
        }
      })
    },

    reorderShapes: (fromIndex, toIndex) => {
      set((state) => {
        const ids = state.shapeState.ids
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= ids.length ||
          toIndex >= ids.length ||
          fromIndex === toIndex
        ) {
          return state
        }

        const newIds = [...ids]
        const [movedId] = newIds.splice(fromIndex, 1)
        if (movedId === undefined) {
          return state
        }
        newIds.splice(toIndex, 0, movedId)

        return {
          shapeState: { ...state.shapeState, ids: newIds },
        }
      })
    },

    setSelectedShapeId: (id) => {
      const state = get()
      const shape = id ? state.shapeState.entities[id] : null

      if (shape) {
        set({
          selectedShapeId: id,
          formWidth: shape.width,
          formHeight: shape.height,
          formBaseColor: shape.baseColor,
          formOpacity: shape.opacity,
          currentShapeType: shape.type,
        })
      } else {
        set({ selectedShapeId: null })
      }
    },

    resetFormToDefaults: () => {
      set({
        selectedShapeId: null,
        currentShapeType: 'ellipse',
        formWidth: 10,
        formHeight: 10,
        formBaseColor: '#007BFF',
        formOpacity: 1,
      })
    },

    setCurrentShapeType: (type) => set({ currentShapeType: type }),
    setFormWidth: (width) => set({ formWidth: width }),
    setFormHeight: (height) => set({ formHeight: height }),
    setFormBaseColor: (color) => set({ formBaseColor: normalizeHexColor(color) }),
    setFormOpacity: (opacity) => set({ formOpacity: opacity }),

    setZoom: (zoom) => set({ zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM) }),
    setCanvasOffset: (offset) => set({ canvasOffset: offset }),

    updateView: (zoom, offset) =>
      set({
        zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM),
        canvasOffset: offset,
      }),

    resetView: (viewportWidth, viewportHeight) => {
      const shapes = denormalizeShapes(get().shapeState)
      const PADDING = 50
      let newZoom = 10
      let newOffset = { x: 0, y: 0 }

      if (shapes.length > 0) {
        let minX = Infinity
        let minY = Infinity
        let maxX = -Infinity
        let maxY = -Infinity

        for (const shape of shapes) {
          minX = Math.min(minX, shape.position.x)
          minY = Math.min(minY, shape.position.y)
          maxX = Math.max(maxX, shape.position.x + shape.width)
          maxY = Math.max(maxY, shape.position.y + shape.height)
        }

        const worldW = maxX - minX
        const worldH = maxY - minY

        if (worldW > 0 && worldH > 0) {
          const availableW = Math.max(1, viewportWidth - 2 * PADDING)
          const availableH = Math.max(1, viewportHeight - 2 * PADDING)
          const zoomToFitW = availableW / worldW
          const zoomToFitH = availableH / worldH
          newZoom = clamp(Math.min(zoomToFitW, zoomToFitH), MIN_ZOOM, MAX_ZOOM)

          const worldCenterX = (minX + maxX) / 2
          const worldCenterY = (minY + maxY) / 2
          const viewportCenterX = viewportWidth / 2
          const viewportCenterY = viewportHeight / 2

          newOffset = {
            x: viewportCenterX - worldCenterX * newZoom,
            y: viewportCenterY - worldCenterY * newZoom,
          }
        }
      }

      set({ zoom: newZoom, canvasOffset: newOffset })
    },

    setControlsPanelOpen: (open) => set({ isControlsPanelOpen: open }),
    setShapeListOpen: (open) => set({ isShapeListOpen: open }),
    toggleControlsPanel: () =>
      set((state) => ({ isControlsPanelOpen: !state.isControlsPanelOpen })),
    toggleShapeList: () => set((state) => ({ isShapeListOpen: !state.isShapeListOpen })),
    setSettingsOpen: (open) => set({ settingsOpen: open }),

    hydrate: (data) => {
      const shapes = data.shapes ?? []
      const shapeState = normalizeShapes(shapes)

      set({
        shapeState,
        selectedShapeId: null,
        zoom: clamp(data.zoom ?? 10, MIN_ZOOM, MAX_ZOOM),
        canvasOffset: data.canvasOffset ?? { x: 0, y: 0 },
        isControlsPanelOpen: data.isControlsPanelOpen ?? false,
        isShapeListOpen: data.isShapeListOpen ?? false,
      })
    },
  })),
)

/** Selects all shapes in display order, omitting missing entity entries. */
export const selectShapes = (state: WorkspaceState): Array<ShapeData> => {
  const shapes: Array<ShapeData> = []

  for (const id of state.shapeState.ids) {
    const shape = state.shapeState.entities[id]
    if (shape !== undefined) {
      shapes.push(shape)
    }
  }

  return shapes
}

/** Selects the currently selected shape entity, or undefined when none is selected. */
export const selectSelectedShape = (state: WorkspaceState): ShapeData | undefined =>
  state.selectedShapeId ? state.shapeState.entities[state.selectedShapeId] : undefined

/** Selects whether a shape is currently being edited. */
export const selectIsEditing = (state: WorkspaceState): boolean => state.selectedShapeId !== null

/** Builds the version-1 persisted workspace snapshot from the current store state. */
export function getPersistedWorkspace(): PersistedWorkspace {
  const state = useWorkspaceStore.getState()
  return {
    version: 1,
    shapes: denormalizeShapes(state.shapeState),
    zoom: state.zoom,
    canvasOffset: state.canvasOffset,
    isControlsPanelOpen: state.isControlsPanelOpen,
    isShapeListOpen: state.isShapeListOpen,
  }
}
