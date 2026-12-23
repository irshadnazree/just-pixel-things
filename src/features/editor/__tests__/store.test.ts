import { beforeEach, describe, expect, it } from 'vitest'

import type { ShapeData } from '../constants.ts'
import {
  getPersistedWorkspace,
  selectIsEditing,
  selectSelectedShape,
  selectShapes,
  useWorkspaceStore,
} from '../store.ts'

function resetStore(): void {
  useWorkspaceStore.setState({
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
  })
}

function makeShape(shape: Partial<ShapeData> & { id: number }): ShapeData {
  return {
    type: 'ellipse',
    width: 20,
    height: 20,
    baseColor: '#007BFF',
    opacity: 1,
    position: { x: 0, y: 0 },
    ...shape,
  }
}

function shapeIds(): Array<number> {
  return useWorkspaceStore.getState().shapeState.ids
}

describe('workspace store', () => {
  beforeEach(() => {
    resetStore()
  })

  describe('addShape', () => {
    it('adds a valid shape, rounds its position, and resets the form', () => {
      const store = useWorkspaceStore.getState()
      store.setCurrentShapeType('box')
      store.setFormWidth(30)
      store.setFormHeight(40)
      store.setFormBaseColor('#FF5733')
      store.setFormOpacity(0.5)

      const added = useWorkspaceStore.getState().addShape({ x: 10.4, y: 20.6 })

      expect(added).toBe(true)
      const state = useWorkspaceStore.getState()
      expect(state.shapeState.ids).toHaveLength(1)
      const shape = selectShapes(state)[0]
      expect(shape).toEqual({
        id: shape.id,
        type: 'box',
        width: 30,
        height: 40,
        baseColor: '#FF5733',
        opacity: 0.5,
        position: { x: 10, y: 21 },
      })
      expect(state.selectedShapeId).toBeNull()
      expect(state.currentShapeType).toBe('ellipse')
      expect(state.formWidth).toBe(10)
      expect(state.formHeight).toBe(10)
      expect(state.formBaseColor).toBe('#007BFF')
      expect(state.formOpacity).toBe(1)
    })

    it.each([
      [null, 10],
      [0, 10],
      [-5, 10],
      [10, null],
      [10, 0],
      [10, -1],
    ])('rejects invalid dimensions width=%s height=%s', (width, height) => {
      const store = useWorkspaceStore.getState()
      store.setFormWidth(width)
      store.setFormHeight(height)

      const added = useWorkspaceStore.getState().addShape({ x: 1, y: 2 })

      expect(added).toBe(false)
      expect(shapeIds()).toHaveLength(0)
    })

    it('produces unique ids for back-to-back calls within the same millisecond', () => {
      useWorkspaceStore.getState().addShape({ x: 1, y: 1 })
      useWorkspaceStore.getState().addShape({ x: 2, y: 2 })
      useWorkspaceStore.getState().addShape({ x: 3, y: 3 })

      const ids = shapeIds()
      expect(ids).toHaveLength(3)
      expect(new Set(ids).size).toBe(3)
      expect(selectShapes(useWorkspaceStore.getState())).toHaveLength(3)
    })

    it('generates an id above the current maximum shape id', () => {
      const seededId = 9_999_999_999_999
      useWorkspaceStore.getState().hydrate({ shapes: [makeShape({ id: seededId })] })

      expect(useWorkspaceStore.getState().addShape({ x: 0, y: 0 })).toBe(true)

      expect(shapeIds()).toEqual([seededId, seededId + 1])
    })
  })

  describe('selection and form sync', () => {
    it('syncs the form fields to the selected shape', () => {
      const shape = makeShape({
        id: 42,
        type: 'crescent',
        width: 77,
        height: 33,
        baseColor: '#00C2A8',
        opacity: 0.35,
      })
      useWorkspaceStore.getState().hydrate({ shapes: [shape] })

      useWorkspaceStore.getState().setSelectedShapeId(42)

      const state = useWorkspaceStore.getState()
      expect(state.selectedShapeId).toBe(42)
      expect(state.currentShapeType).toBe('crescent')
      expect(state.formWidth).toBe(77)
      expect(state.formHeight).toBe(33)
      expect(state.formBaseColor).toBe('#00C2A8')
      expect(state.formOpacity).toBe(0.35)
    })

    it('clears selection when selecting an unknown id or null', () => {
      useWorkspaceStore.getState().hydrate({ shapes: [makeShape({ id: 7 })] })
      useWorkspaceStore.getState().setSelectedShapeId(7)
      expect(useWorkspaceStore.getState().selectedShapeId).toBe(7)

      useWorkspaceStore.getState().setSelectedShapeId(999)
      expect(useWorkspaceStore.getState().selectedShapeId).toBeNull()

      useWorkspaceStore.getState().setSelectedShapeId(7)
      useWorkspaceStore.getState().setSelectedShapeId(null)
      expect(useWorkspaceStore.getState().selectedShapeId).toBeNull()
    })

    it('derives selection selectors from store state', () => {
      const shape = makeShape({ id: 3, baseColor: '#123456' })
      useWorkspaceStore.getState().hydrate({ shapes: [shape, makeShape({ id: 4 })] })

      expect(selectShapes(useWorkspaceStore.getState())).toHaveLength(2)
      expect(selectSelectedShape(useWorkspaceStore.getState())).toBeUndefined()
      expect(selectIsEditing(useWorkspaceStore.getState())).toBe(false)

      useWorkspaceStore.getState().setSelectedShapeId(3)

      expect(selectSelectedShape(useWorkspaceStore.getState())?.baseColor).toBe('#123456')
      expect(selectIsEditing(useWorkspaceStore.getState())).toBe(true)
    })

    it('updates the selected shape from the form and resets afterwards', () => {
      useWorkspaceStore.getState().hydrate({ shapes: [makeShape({ id: 5 })] })
      useWorkspaceStore.getState().setSelectedShapeId(5)
      useWorkspaceStore.getState().setFormWidth(55)
      useWorkspaceStore.getState().setFormHeight(66)
      useWorkspaceStore.getState().setFormBaseColor('#ABCDEF')
      useWorkspaceStore.getState().setFormOpacity(0.8)

      const updated = useWorkspaceStore.getState().updateSelectedShape()

      expect(updated).toBe(true)
      const state = useWorkspaceStore.getState()
      expect(selectShapes(state)[0]).toMatchObject({
        id: 5,
        width: 55,
        height: 66,
        baseColor: '#ABCDEF',
        opacity: 0.8,
      })
      expect(state.selectedShapeId).toBeNull()
      expect(state.currentShapeType).toBe('ellipse')
      expect(state.formWidth).toBe(10)
      expect(state.formHeight).toBe(10)
      expect(state.formBaseColor).toBe('#007BFF')
      expect(state.formOpacity).toBe(1)
    })

    it('refuses to update when nothing is selected or form dimensions are invalid', () => {
      useWorkspaceStore.getState().setFormWidth(25)
      expect(useWorkspaceStore.getState().updateSelectedShape()).toBe(false)

      useWorkspaceStore.getState().hydrate({ shapes: [makeShape({ id: 5, width: 20 })] })
      useWorkspaceStore.getState().setSelectedShapeId(5)
      useWorkspaceStore.getState().setFormWidth(0)
      expect(useWorkspaceStore.getState().updateSelectedShape()).toBe(false)

      useWorkspaceStore.getState().setFormWidth(25)
      useWorkspaceStore.getState().setFormHeight(null)
      expect(useWorkspaceStore.getState().updateSelectedShape()).toBe(false)

      expect(selectShapes(useWorkspaceStore.getState())[0].width).toBe(20)
      expect(useWorkspaceStore.getState().selectedShapeId).toBe(5)
    })

    it('resets form defaults and clears selection', () => {
      const store = useWorkspaceStore.getState()
      store.setCurrentShapeType('box')
      store.setFormWidth(99)
      store.setFormHeight(88)
      store.setFormBaseColor('#000000')
      store.setFormOpacity(0)
      useWorkspaceStore.getState().hydrate({ shapes: [makeShape({ id: 1 })] })
      useWorkspaceStore.getState().setSelectedShapeId(1)

      useWorkspaceStore.getState().resetFormToDefaults()

      const state = useWorkspaceStore.getState()
      expect(state.selectedShapeId).toBeNull()
      expect(state.currentShapeType).toBe('ellipse')
      expect(state.formWidth).toBe(10)
      expect(state.formHeight).toBe(10)
      expect(state.formBaseColor).toBe('#007BFF')
      expect(state.formOpacity).toBe(1)
    })
  })

  describe('removeShape', () => {
    it('removes the selected shape and syncs form fields to the first remaining shape', () => {
      useWorkspaceStore.getState().hydrate({
        shapes: [
          makeShape({
            id: 1,
            type: 'crescent',
            width: 32,
            height: 18,
            baseColor: '#FF5500',
            opacity: 0.4,
          }),
          makeShape({ id: 2, type: 'box', width: 50, height: 60, baseColor: '#112233' }),
          makeShape({ id: 3 }),
        ],
      })
      useWorkspaceStore.getState().setSelectedShapeId(2)

      useWorkspaceStore.getState().removeShape(2)

      const state = useWorkspaceStore.getState()
      expect(state.shapeState.ids).toEqual([1, 3])
      expect(state.shapeState.entities[2]).toBeUndefined()
      expect(state.selectedShapeId).toBe(1)
      expect(state.currentShapeType).toBe('crescent')
      expect(state.formWidth).toBe(32)
      expect(state.formHeight).toBe(18)
      expect(state.formBaseColor).toBe('#FF5500')
      expect(state.formOpacity).toBe(0.4)
    })

    it('keeps the current selection when removing another shape', () => {
      useWorkspaceStore
        .getState()
        .hydrate({ shapes: [makeShape({ id: 1 }), makeShape({ id: 2 }), makeShape({ id: 3 })] })
      useWorkspaceStore.getState().setSelectedShapeId(3)

      useWorkspaceStore.getState().removeShape(1)

      expect(shapeIds()).toEqual([2, 3])
      expect(useWorkspaceStore.getState().selectedShapeId).toBe(3)
    })

    it('clears selection and resets form defaults when removing the last selected shape', () => {
      useWorkspaceStore
        .getState()
        .hydrate({ shapes: [makeShape({ id: 1, type: 'box', width: 44, baseColor: '#224466' })] })
      useWorkspaceStore.getState().setSelectedShapeId(1)

      useWorkspaceStore.getState().removeShape(1)

      const state = useWorkspaceStore.getState()
      expect(shapeIds()).toEqual([])
      expect(state.selectedShapeId).toBeNull()
      expect(state.currentShapeType).toBe('ellipse')
      expect(state.formWidth).toBe(10)
      expect(state.formHeight).toBe(10)
      expect(state.formBaseColor).toBe('#007BFF')
      expect(state.formOpacity).toBe(1)
    })
  })

  describe('moveShape and moveShapeLayer', () => {
    it('moves an existing shape position', () => {
      useWorkspaceStore.getState().hydrate({ shapes: [makeShape({ id: 9 })] })

      useWorkspaceStore.getState().moveShape(9, { x: 123, y: -45 })

      expect(useWorkspaceStore.getState().shapeState.entities[9].position).toEqual({
        x: 123,
        y: -45,
      })
    })

    it('ignores moving an unknown shape id', () => {
      useWorkspaceStore.getState().hydrate({ shapes: [makeShape({ id: 9 })] })
      const before = useWorkspaceStore.getState().shapeState

      useWorkspaceStore.getState().moveShape(404, { x: 5, y: 5 })

      expect(useWorkspaceStore.getState().shapeState).toBe(before)
      expect(useWorkspaceStore.getState().shapeState.entities[404]).toBeUndefined()
    })

    it('moves a shape to the front and to the back', () => {
      useWorkspaceStore
        .getState()
        .hydrate({ shapes: [makeShape({ id: 1 }), makeShape({ id: 2 }), makeShape({ id: 3 })] })

      useWorkspaceStore.getState().moveShapeLayer(1, 'toFront')
      expect(shapeIds()).toEqual([2, 3, 1])

      useWorkspaceStore.getState().moveShapeLayer(3, 'toBack')
      expect(shapeIds()).toEqual([3, 2, 1])
    })

    it('moves a shape forward and backward by one position', () => {
      useWorkspaceStore.getState().hydrate({
        shapes: [
          makeShape({ id: 1 }),
          makeShape({ id: 2 }),
          makeShape({ id: 3 }),
          makeShape({ id: 4 }),
        ],
      })

      useWorkspaceStore.getState().moveShapeLayer(1, 'forward')
      expect(shapeIds()).toEqual([2, 1, 3, 4])

      useWorkspaceStore.getState().moveShapeLayer(4, 'backward')
      expect(shapeIds()).toEqual([2, 1, 4, 3])
    })

    it('leaves order unchanged at boundaries and for unknown ids', () => {
      useWorkspaceStore
        .getState()
        .hydrate({ shapes: [makeShape({ id: 1 }), makeShape({ id: 2 }), makeShape({ id: 3 })] })

      useWorkspaceStore.getState().moveShapeLayer(3, 'forward')
      expect(shapeIds()).toEqual([1, 2, 3])

      useWorkspaceStore.getState().moveShapeLayer(1, 'backward')
      expect(shapeIds()).toEqual([1, 2, 3])

      useWorkspaceStore.getState().moveShapeLayer(99, 'toFront')
      expect(shapeIds()).toEqual([1, 2, 3])
    })
  })

  describe('reorderShapes', () => {
    it('moves a shape from one index to another', () => {
      useWorkspaceStore.getState().hydrate({
        shapes: [
          makeShape({ id: 1 }),
          makeShape({ id: 2 }),
          makeShape({ id: 3 }),
          makeShape({ id: 4 }),
        ],
      })

      useWorkspaceStore.getState().reorderShapes(0, 2)

      expect(shapeIds()).toEqual([2, 3, 1, 4])
    })

    it('ignores out-of-bounds or identical indices', () => {
      useWorkspaceStore
        .getState()
        .hydrate({ shapes: [makeShape({ id: 1 }), makeShape({ id: 2 }), makeShape({ id: 3 })] })
      const before = useWorkspaceStore.getState().shapeState

      useWorkspaceStore.getState().reorderShapes(-1, 0)
      useWorkspaceStore.getState().reorderShapes(0, -1)
      useWorkspaceStore.getState().reorderShapes(0, 10)
      useWorkspaceStore.getState().reorderShapes(5, 0)
      useWorkspaceStore.getState().reorderShapes(1, 1)

      expect(useWorkspaceStore.getState().shapeState).toBe(before)
      expect(shapeIds()).toEqual([1, 2, 3])
    })
  })

  describe('viewport actions', () => {
    it('clamps zoom and updateView values', () => {
      useWorkspaceStore.getState().setZoom(2)
      expect(useWorkspaceStore.getState().zoom).toBe(2)

      useWorkspaceStore.getState().setZoom(0.01)
      expect(useWorkspaceStore.getState().zoom).toBe(0.5)

      useWorkspaceStore.getState().setZoom(999)
      expect(useWorkspaceStore.getState().zoom).toBe(100)

      useWorkspaceStore.getState().updateView(1.5, { x: 5, y: 6 })
      expect(useWorkspaceStore.getState().zoom).toBe(1.5)
      expect(useWorkspaceStore.getState().canvasOffset).toEqual({ x: 5, y: 6 })

      useWorkspaceStore.getState().updateView(0.001, { x: -2, y: 3 })
      expect(useWorkspaceStore.getState().zoom).toBe(0.5)
      expect(useWorkspaceStore.getState().canvasOffset).toEqual({ x: -2, y: 3 })

      useWorkspaceStore.getState().updateView(500, { x: 0, y: 0 })
      expect(useWorkspaceStore.getState().zoom).toBe(100)
    })

    it('fits a multi-shape bounding box in the viewport with padding', () => {
      useWorkspaceStore.getState().hydrate({
        shapes: [
          makeShape({ id: 1, width: 100, height: 50, position: { x: 100, y: 100 } }),
          makeShape({ id: 2, width: 40, height: 30, position: { x: 260, y: 200 } }),
        ],
      })

      useWorkspaceStore.getState().resetView(800, 600)

      const state = useWorkspaceStore.getState()
      expect(state.zoom).toBeCloseTo(3.5, 6)
      expect(state.canvasOffset.x).toBeCloseTo(-300, 6)
      expect(state.canvasOffset.y).toBeCloseTo(-277.5, 6)
    })

    it('clamps resetView fit zoom to the maximum zoom', () => {
      useWorkspaceStore
        .getState()
        .hydrate({ shapes: [makeShape({ id: 1, width: 1, height: 1, position: { x: 0, y: 0 } })] })

      useWorkspaceStore.getState().resetView(800, 600)

      expect(useWorkspaceStore.getState().zoom).toBe(100)
    })

    it('resets view to defaults when no shapes exist', () => {
      useWorkspaceStore.getState().setZoom(4)
      useWorkspaceStore.getState().setCanvasOffset({ x: 20, y: 30 })

      useWorkspaceStore.getState().resetView(800, 600)

      const state = useWorkspaceStore.getState()
      expect(state.zoom).toBe(10)
      expect(state.canvasOffset).toEqual({ x: 0, y: 0 })
    })
  })

  describe('UI and hydration', () => {
    it('tracks transient settings sheet state outside persisted data', () => {
      expect(useWorkspaceStore.getState().settingsOpen).toBe(false)

      useWorkspaceStore.getState().setSettingsOpen(true)
      expect(useWorkspaceStore.getState().settingsOpen).toBe(true)

      useWorkspaceStore.getState().setSettingsOpen(false)
      expect(useWorkspaceStore.getState().settingsOpen).toBe(false)

      useWorkspaceStore.getState().setSettingsOpen(true)
      useWorkspaceStore.getState().setControlsPanelOpen(true)
      useWorkspaceStore.getState().setShapeListOpen(true)
      const persisted = getPersistedWorkspace()
      expect(persisted).toEqual({
        version: 1,
        shapes: [],
        zoom: 10,
        canvasOffset: { x: 0, y: 0 },
        isControlsPanelOpen: true,
        isShapeListOpen: true,
      })
      expect('settingsOpen' in persisted).toBe(false)
    })

    it('hydrates shapes, clamps zoom, applies defaults, and always clears selection', () => {
      useWorkspaceStore.getState().hydrate({ shapes: [makeShape({ id: 1 })] })
      useWorkspaceStore.getState().setSelectedShapeId(1)
      expect(useWorkspaceStore.getState().selectedShapeId).toBe(1)

      const shapes = [makeShape({ id: 8, baseColor: '#FFAA00' }), makeShape({ id: 9 })]
      useWorkspaceStore.getState().hydrate({
        shapes,
        zoom: 0.01,
        canvasOffset: { x: 12, y: -34 },
        isControlsPanelOpen: true,
        isShapeListOpen: true,
      })

      let state = useWorkspaceStore.getState()
      expect(state.selectedShapeId).toBeNull()
      expect(state.shapeState.ids).toEqual([8, 9])
      expect(selectShapes(state)).toEqual(shapes)
      expect(state.zoom).toBe(0.5)
      expect(state.canvasOffset).toEqual({ x: 12, y: -34 })
      expect(state.isControlsPanelOpen).toBe(true)
      expect(state.isShapeListOpen).toBe(true)

      state.hydrate({ zoom: 500 })
      state = useWorkspaceStore.getState()
      expect(state.zoom).toBe(100)
      expect(state.shapeState.ids).toEqual([])
      expect(state.canvasOffset).toEqual({ x: 0, y: 0 })
      expect(state.isControlsPanelOpen).toBe(false)
      expect(state.isShapeListOpen).toBe(false)

      state.hydrate({})
      expect(useWorkspaceStore.getState().zoom).toBe(10)
    })

    it('strips alpha digits from 8-digit hex colors across form, add, and update persistence', () => {
      const store = useWorkspaceStore.getState()
      store.setFormBaseColor('#11223380')
      expect(useWorkspaceStore.getState().formBaseColor).toBe('#112233')

      expect(useWorkspaceStore.getState().addShape({ x: 5, y: 6 })).toBe(true)
      const addedId = shapeIds()[0]
      expect(getPersistedWorkspace().shapes[0].baseColor).toBe('#112233')

      useWorkspaceStore.getState().setSelectedShapeId(addedId)
      useWorkspaceStore.getState().setFormBaseColor('#ff000080')
      expect(useWorkspaceStore.getState().updateSelectedShape()).toBe(true)
      expect(getPersistedWorkspace().shapes[0].baseColor).toBe('#ff0000')
    })
  })
})
