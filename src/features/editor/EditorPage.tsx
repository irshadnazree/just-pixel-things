import { Surface, useToast } from '@irshadnazree/just-things-ui'
import { useMemo } from 'react'
import { useShallow } from 'zustand/shallow'

import { SettingsDock } from '../../shared/components/SettingsDock'
import { SiteHeader } from '../../shared/components/SiteHeader'
import { CanvasArea } from './components/CanvasArea'
import { ControlsPanel } from './components/ControlsPanel'
import { ShapeActionBar } from './components/ShapeActionBar'
import { ShapeList } from './components/ShapeList'
import { selectIsEditing, selectShapes, useWorkspaceStore } from './store'
import { useCanvasInteraction } from './use-canvas-interaction'

/**
 * Editor page: shape controls and the layer list in the settings dock, with the interactive
 * pixel canvas workspace and its header.
 */
export default function EditorPage() {
  const initialView = useMemo(
    () => ({
      zoom: useWorkspaceStore.getState().zoom,
      canvasOffset: useWorkspaceStore.getState().canvasOffset,
    }),
    [],
  )

  const shapes = useWorkspaceStore(useShallow(selectShapes))
  const selectedShapeId = useWorkspaceStore((state) => state.selectedShapeId)
  const isEditing = useWorkspaceStore(selectIsEditing)
  const formWidth = useWorkspaceStore((state) => state.formWidth)
  const formHeight = useWorkspaceStore((state) => state.formHeight)
  const settingsOpen = useWorkspaceStore((state) => state.settingsOpen)
  const setSettingsOpen = useWorkspaceStore((state) => state.setSettingsOpen)
  const setSelectedShapeId = useWorkspaceStore((state) => state.setSelectedShapeId)
  const moveShape = useWorkspaceStore((state) => state.moveShape)
  const addShape = useWorkspaceStore((state) => state.addShape)
  const updateSelectedShape = useWorkspaceStore((state) => state.updateSelectedShape)
  const updateView = useWorkspaceStore((state) => state.updateView)
  const storeResetView = useWorkspaceStore((state) => state.resetView)
  const toast = useToast()

  const canvasInteraction = useCanvasInteraction({
    shapes,
    selectedShapeId,
    onShapeSelect: setSelectedShapeId,
    onShapeMove: moveShape,
    initialZoom: initialView.zoom,
    initialCanvasOffset: initialView.canvasOffset,
    onViewChange: updateView,
  })

  const handleResetView = () => {
    const container = canvasInteraction.viewportContainerRef.current
    if (container) {
      const { width, height } = container.getBoundingClientRect()
      storeResetView(width, height)
    }
    canvasInteraction.resetView()
  }

  const handleSubmit = () => {
    if (isEditing) {
      const success = updateSelectedShape()
      if (!success) {
        toast.error('Width and height must be positive whole numbers')
      } else {
        setSettingsOpen(false)
      }
      return
    }

    let initialX = 50
    let initialY = 50
    const container = canvasInteraction.viewportContainerRef.current
    if (container) {
      const { width: cw, height: ch } = container.getBoundingClientRect()
      initialX =
        (cw / 2 - canvasInteraction.canvasOffset.x) / canvasInteraction.zoom - (formWidth ?? 0) / 2
      initialY =
        (ch / 2 - canvasInteraction.canvasOffset.y) / canvasInteraction.zoom - (formHeight ?? 0) / 2
    }

    const success = addShape({ x: initialX, y: initialY })
    if (!success) {
      toast.error('Width and height must be positive whole numbers')
    } else {
      setSettingsOpen(false)
    }
  }

  return (
    <div className="app">
      <SiteHeader current="/" badgeTitle="Shapes are generated and saved locally in your browser" />
      <SettingsDock
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title="Controls"
        footer={<ShapeActionBar onSubmit={handleSubmit} />}
      >
        <ControlsPanel />
        <ShapeList />
      </SettingsDock>
      <main className="main">
        <Surface padding="none" className="workspace">
          <CanvasArea
            viewportContainerRef={canvasInteraction.viewportContainerRef}
            zoom={canvasInteraction.zoom}
            canvasOffset={canvasInteraction.canvasOffset}
            shapes={shapes}
            selectedShapeId={selectedShapeId}
            snappingGuides={canvasInteraction.snappingGuides}
            isDraggingShape={canvasInteraction.isDraggingShape}
            visualDragPosition={canvasInteraction.visualDragPosition}
            cursor={canvasInteraction.cursor}
            onPointerDown={canvasInteraction.handlePointerDown}
            onResetView={handleResetView}
          />
        </Surface>
      </main>
    </div>
  )
}
