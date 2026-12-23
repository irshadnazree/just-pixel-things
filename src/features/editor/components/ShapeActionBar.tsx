import {
  Button,
  CheckIcon,
  Glass,
  PlusIcon,
  SlidersHorizontalIcon,
} from '@irshadnazree/just-things-ui'

import { selectIsEditing, selectSelectedShape, useWorkspaceStore } from '../store.ts'

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

/** Bottom action bar: mobile settings summary and the primary add or update button. */
export function ShapeActionBar({ onSubmit }: { onSubmit: () => void }) {
  const isEditing = useWorkspaceStore(selectIsEditing)
  const selectedShape = useWorkspaceStore(selectSelectedShape)
  const currentShapeType = useWorkspaceStore((s) => s.currentShapeType)
  const formWidth = useWorkspaceStore((s) => s.formWidth)
  const formHeight = useWorkspaceStore((s) => s.formHeight)
  const shapeCount = useWorkspaceStore((s) => s.shapeState.ids.length)
  const setSettingsOpen = useWorkspaceStore((s) => s.setSettingsOpen)

  const editingType = selectedShape?.type ?? 'shape'
  const summary = [
    isEditing ? `Editing ${editingType}` : capitalize(currentShapeType),
    `${formWidth ?? '–'}×${formHeight ?? '–'}px`,
    `${shapeCount} ${shapeCount === 1 ? 'layer' : 'layers'}`,
  ].join(' · ')

  return (
    <Glass level="chrome" className="run-bar">
      <div className="run-settings">
        <span className="run-settings-text">{summary}</span>
        <Button size="sm" onClick={() => setSettingsOpen(true)}>
          <SlidersHorizontalIcon size={14} /> Controls
        </Button>
      </div>
      <Button className="run-button" variant="primary" onClick={onSubmit}>
        {isEditing ? (
          <>
            <CheckIcon size={14} /> Update {editingType}
          </>
        ) : (
          <>
            <PlusIcon size={14} /> Add {currentShapeType}
          </>
        )}
      </Button>
    </Glass>
  )
}
