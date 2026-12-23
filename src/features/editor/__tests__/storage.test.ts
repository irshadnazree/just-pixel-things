import { beforeEach, describe, expect, it } from 'vitest'

import type { ShapeData } from '../constants.ts'
import { STORAGE_KEY, loadWorkspace, saveWorkspace } from '../storage.ts'
import type { PersistedWorkspace } from '../store.ts'
import { selectShapes, useWorkspaceStore } from '../store.ts'

const V1_FIXTURE = `{
  "version": 1,
  "shapes": [
    {
      "id": 1001,
      "type": "ellipse",
      "width": 120,
      "height": 80,
      "baseColor": "#FF5733",
      "opacity": 0.75,
      "position": { "x": 14, "y": -22 }
    },
    {
      "id": 1002,
      "type": "crescent",
      "width": 64,
      "height": 96,
      "baseColor": "#00C2A8",
      "opacity": 0.4,
      "position": { "x": 240, "y": 35 }
    },
    {
      "id": 1003,
      "type": "box",
      "width": 50,
      "height": 50,
      "baseColor": "#8E44AD",
      "opacity": 1,
      "position": { "x": -30, "y": 118 }
    }
  ],
  "zoom": 14.5,
  "canvasOffset": { "x": 120, "y": -45 },
  "isControlsPanelOpen": true,
  "isShapeListOpen": false
}`

const FIXTURE_SHAPES: Array<ShapeData> = [
  {
    id: 1001,
    type: 'ellipse',
    width: 120,
    height: 80,
    baseColor: '#FF5733',
    opacity: 0.75,
    position: { x: 14, y: -22 },
  },
  {
    id: 1002,
    type: 'crescent',
    width: 64,
    height: 96,
    baseColor: '#00C2A8',
    opacity: 0.4,
    position: { x: 240, y: 35 },
  },
  {
    id: 1003,
    type: 'box',
    width: 50,
    height: 50,
    baseColor: '#8E44AD',
    opacity: 1,
    position: { x: -30, y: 118 },
  },
]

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

function storedPayload(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    version: 1,
    shapes: [],
    zoom: 10,
    canvasOffset: { x: 0, y: 0 },
    isControlsPanelOpen: false,
    isShapeListOpen: false,
    ...overrides,
  })
}

describe('workspace storage', () => {
  beforeEach(() => {
    localStorage.clear()
    resetStore()
  })

  it('loads and hydrates a version-1 saved workspace fixture verbatim', () => {
    localStorage.setItem(STORAGE_KEY, V1_FIXTURE)

    const loaded = loadWorkspace()
    expect(loaded).not.toBeNull()
    if (loaded === null) {
      throw new Error('Expected version-1 workspace fixture to load')
    }

    expect(loaded.version).toBe(1)
    expect(loaded.shapes).toEqual(FIXTURE_SHAPES)
    expect(loaded.zoom).toBe(14.5)
    expect(loaded.canvasOffset).toEqual({ x: 120, y: -45 })
    expect(loaded.isControlsPanelOpen).toBe(true)
    expect(loaded.isShapeListOpen).toBe(false)

    useWorkspaceStore.setState({ selectedShapeId: 1001 })
    useWorkspaceStore.getState().hydrate(loaded)

    const state = useWorkspaceStore.getState()
    expect(state.selectedShapeId).toBeNull()
    expect(state.shapeState.ids).toEqual([1001, 1002, 1003])
    expect(selectShapes(state)).toEqual(FIXTURE_SHAPES)
    expect(state.zoom).toBe(14.5)
    expect(state.canvasOffset).toEqual({ x: 120, y: -45 })
    expect(state.isControlsPanelOpen).toBe(true)
    expect(state.isShapeListOpen).toBe(false)
    expect(state.settingsOpen).toBe(false)

    const ellipse = state.shapeState.entities[1001]
    expect(ellipse.type).toBe('ellipse')
    expect(ellipse.width).toBe(120)
    expect(ellipse.height).toBe(80)
    expect(ellipse.baseColor).toBe('#FF5733')
    expect(ellipse.opacity).toBe(0.75)
    expect(ellipse.position).toEqual({ x: 14, y: -22 })

    const crescent = state.shapeState.entities[1002]
    expect(crescent.type).toBe('crescent')
    expect(crescent.baseColor).toBe('#00C2A8')
    expect(crescent.opacity).toBe(0.4)
    expect(crescent.position).toEqual({ x: 240, y: 35 })

    const box = state.shapeState.entities[1003]
    expect(box.type).toBe('box')
    expect(box.baseColor).toBe('#8E44AD')
    expect(box.opacity).toBe(1)
    expect(box.position).toEqual({ x: -30, y: 118 })
  })

  it('returns null for missing, corrupt, or non-object stored data', () => {
    expect(loadWorkspace()).toBeNull()

    localStorage.setItem(STORAGE_KEY, '{not valid json')
    expect(loadWorkspace()).toBeNull()

    localStorage.setItem(STORAGE_KEY, 'null')
    expect(loadWorkspace()).toBeNull()

    localStorage.setItem(STORAGE_KEY, '[]')
    expect(loadWorkspace()).toBeNull()
  })

  it('rejects payloads with a version other than 1', () => {
    localStorage.setItem(STORAGE_KEY, storedPayload({ version: 2 }))
    expect(loadWorkspace()).toBeNull()

    localStorage.setItem(STORAGE_KEY, storedPayload({ version: undefined }))
    expect(loadWorkspace()).toBeNull()
  })

  it('clamps out-of-range zoom values on load', () => {
    localStorage.setItem(STORAGE_KEY, storedPayload({ zoom: 0.05 }))
    const clampedLow = loadWorkspace()
    expect(clampedLow).not.toBeNull()
    if (clampedLow === null) {
      throw new Error('Expected low-zoom payload to load')
    }
    expect(clampedLow.zoom).toBe(0.5)

    localStorage.setItem(STORAGE_KEY, storedPayload({ zoom: 500 }))
    const clampedHigh = loadWorkspace()
    expect(clampedHigh).not.toBeNull()
    if (clampedHigh === null) {
      throw new Error('Expected high-zoom payload to load')
    }
    expect(clampedHigh.zoom).toBe(100)
  })

  it('filters invalid shape entries while keeping valid shapes', () => {
    const validEllipse: ShapeData = {
      id: 1,
      type: 'ellipse',
      width: 10,
      height: 20,
      baseColor: '#123456',
      opacity: 0.5,
      position: { x: 1, y: 2 },
    }
    const validBox: ShapeData = {
      id: 2,
      type: 'box',
      width: 30,
      height: 40,
      baseColor: '#ABCDEF',
      opacity: 1,
      position: { x: -5, y: 6 },
    }
    localStorage.setItem(
      STORAGE_KEY,
      storedPayload({
        shapes: [
          validEllipse,
          null,
          {
            id: 3,
            type: 'ellipse',
            width: 0,
            height: 10,
            baseColor: '#000000',
            opacity: 1,
            position: { x: 0, y: 0 },
          },
          {
            id: 4,
            type: 'triangle',
            width: 10,
            height: 10,
            baseColor: '#000000',
            opacity: 1,
            position: { x: 0, y: 0 },
          },
          {
            id: 5,
            type: 'box',
            width: 10,
            height: 10,
            baseColor: '#000000',
            opacity: 1.5,
            position: { x: 0, y: 0 },
          },
          {
            id: 6,
            type: 'box',
            width: 10,
            height: 10,
            baseColor: '#000000',
            opacity: 1,
            position: 'nope',
          },
          {
            id: 7,
            type: 'box',
            width: 10,
            height: -4,
            baseColor: '#000000',
            opacity: 1,
            position: { x: 0, y: 0 },
          },
          {
            id: 8,
            type: 'box',
            width: '10',
            height: 10,
            baseColor: '#000000',
            opacity: 1,
            position: { x: 0, y: 0 },
          },
          {
            id: 9,
            type: 'box',
            width: 10,
            height: 10,
            baseColor: 123,
            opacity: 1,
            position: { x: 0, y: 0 },
          },
          validBox,
        ],
      }),
    )

    const loaded = loadWorkspace()
    expect(loaded).not.toBeNull()
    if (loaded === null) {
      throw new Error('Expected payload with filtered shapes to load')
    }
    expect(loaded.shapes).toEqual([validEllipse, validBox])
  })

  it('round-trips a saved workspace through localStorage', () => {
    const workspace: PersistedWorkspace = {
      version: 1,
      shapes: FIXTURE_SHAPES,
      zoom: 2.5,
      canvasOffset: { x: -18, y: 64 },
      isControlsPanelOpen: true,
      isShapeListOpen: true,
    }

    saveWorkspace(workspace)

    const raw = localStorage.getItem(STORAGE_KEY)
    expect(raw).not.toBeNull()
    expect(raw).toContain('"version":1')

    const loaded = loadWorkspace()
    expect(loaded).toEqual(workspace)
  })

  it('clamps zoom when saving out-of-range values', () => {
    const workspace: PersistedWorkspace = {
      version: 1,
      shapes: [],
      zoom: 0.001,
      canvasOffset: { x: 0, y: 0 },
      isControlsPanelOpen: false,
      isShapeListOpen: false,
    }

    saveWorkspace(workspace)
    const loadedLow = loadWorkspace()
    expect(loadedLow).not.toBeNull()
    if (loadedLow === null) {
      throw new Error('Expected clamped low-zoom payload to load')
    }
    expect(loadedLow.zoom).toBe(0.5)

    saveWorkspace({ ...workspace, zoom: 9999 })
    const loadedHigh = loadWorkspace()
    expect(loadedHigh).not.toBeNull()
    if (loadedHigh === null) {
      throw new Error('Expected clamped high-zoom payload to load')
    }
    expect(loadedHigh.zoom).toBe(100)
  })
})
