import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { Tag } from '@irshadnazree/just-things-ui'
import { useShallow } from 'zustand/shallow'

import { Section } from '../../../shared/components/controls.tsx'
import { selectShapes, useWorkspaceStore } from '../store.ts'
import { SortableShapeRow } from './SortableShapeRow.tsx'

/** Layers panel listing the canvas shapes, with drag and keyboard reordering. */
export function ShapeList() {
  const shapes = useWorkspaceStore(useShallow(selectShapes))
  const selectedShapeId = useWorkspaceStore((s) => s.selectedShapeId)
  const setSelectedShapeId = useWorkspaceStore((s) => s.setSelectedShapeId)
  const removeShape = useWorkspaceStore((s) => s.removeShape)
  const reorderShapes = useWorkspaceStore((s) => s.reorderShapes)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) {
      return
    }

    const oldIndex = shapes.findIndex((shape) => shape.id === active.id)
    const newIndex = shapes.findIndex((shape) => shape.id === over.id)

    if (oldIndex >= 0 && newIndex >= 0) {
      reorderShapes(oldIndex, newIndex)
    }
  }

  return (
    <Section
      title="Layers"
      aside={
        <Tag tone="neutral" className="jt-num">
          {shapes.length}
        </Tag>
      }
    >
      {shapes.length === 0 ? (
        <p className="note">No shapes on the canvas yet.</p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragEnd={handleDragEnd}
        >
          <div className="layer-list">
            <SortableContext
              items={shapes.map((shape) => shape.id)}
              strategy={verticalListSortingStrategy}
            >
              {shapes.map((shape, index) => (
                <SortableShapeRow
                  key={shape.id}
                  shape={shape}
                  layerNumber={index + 1}
                  isSelected={selectedShapeId === shape.id}
                  onSelect={setSelectedShapeId}
                  onRemove={removeShape}
                />
              ))}
            </SortableContext>
          </div>
        </DndContext>
      )}
    </Section>
  )
}
