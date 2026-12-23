import {
  Button,
  ColorField,
  Field,
  NumberField,
  SegmentedControl,
  Slider,
} from '@irshadnazree/just-things-ui'
import type { SegmentedOption } from '@irshadnazree/just-things-ui'

import { Section } from '../../../shared/components/controls'
import { INTEGER_FORMAT } from '../../../shared/components/number-field.ts'
import type { ShapeType } from '../constants.ts'
import { normalizeHexColor } from '../geometry.ts'
import { selectIsEditing, useWorkspaceStore } from '../store.ts'

const SHAPE_TYPE_OPTIONS: ReadonlyArray<SegmentedOption<ShapeType>> = [
  { value: 'ellipse', label: 'Ellipse' },
  { value: 'crescent', label: 'Crescent' },
  { value: 'box', label: 'Box' },
]

/** Sidebar form for the type, size, color and opacity of the shape being added or edited. */
export function ControlsPanel() {
  const isEditing = useWorkspaceStore(selectIsEditing)
  const shapeIds = useWorkspaceStore((s) => s.shapeState.ids)
  const selectedShapeId = useWorkspaceStore((s) => s.selectedShapeId)
  const currentShapeType = useWorkspaceStore((s) => s.currentShapeType)
  const formWidth = useWorkspaceStore((s) => s.formWidth)
  const formHeight = useWorkspaceStore((s) => s.formHeight)
  const formBaseColor = useWorkspaceStore((s) => s.formBaseColor)
  const formOpacity = useWorkspaceStore((s) => s.formOpacity)
  const setCurrentShapeType = useWorkspaceStore((s) => s.setCurrentShapeType)
  const setFormWidth = useWorkspaceStore((s) => s.setFormWidth)
  const setFormHeight = useWorkspaceStore((s) => s.setFormHeight)
  const setFormBaseColor = useWorkspaceStore((s) => s.setFormBaseColor)
  const setFormOpacity = useWorkspaceStore((s) => s.setFormOpacity)
  const resetFormToDefaults = useWorkspaceStore((s) => s.resetFormToDefaults)

  const selectedIndex = selectedShapeId === null ? -1 : shapeIds.indexOf(selectedShapeId)

  return (
    <Section
      title="Shape"
      aside={
        isEditing && (
          <>
            <span className="note">
              {selectedIndex === -1 ? 'Editing' : `Editing #${selectedIndex + 1}`}
            </span>
            <Button variant="ghost" size="sm" onClick={resetFormToDefaults}>
              Cancel edit
            </Button>
          </>
        )
      }
    >
      <Field label="Type">
        <SegmentedControl<ShapeType>
          aria-label="Shape type"
          value={currentShapeType}
          disabled={isEditing}
          options={SHAPE_TYPE_OPTIONS}
          onValueChange={setCurrentShapeType}
        />
      </Field>
      <div className="jt-field" role="group" aria-label="Dimensions">
        <span className="jt-field__label" aria-hidden="true">
          Dimensions
        </span>
        <div className="inline-fields">
          <NumberField
            size="sm"
            min={1}
            step={1}
            format={INTEGER_FORMAT}
            prefix="W"
            suffix="px"
            aria-label="Width"
            value={formWidth}
            onValueChange={(v) => setFormWidth(v === null ? null : Math.round(v))}
          />
          <NumberField
            size="sm"
            min={1}
            step={1}
            format={INTEGER_FORMAT}
            prefix="H"
            suffix="px"
            aria-label="Height"
            value={formHeight}
            onValueChange={(v) => setFormHeight(v === null ? null : Math.round(v))}
          />
        </div>
      </div>
      <Field label="Color">
        <ColorField
          aria-label="Shape color"
          format="hex"
          alpha={false}
          size="sm"
          value={formBaseColor}
          onValueChange={(v) => setFormBaseColor(normalizeHexColor(v))}
        />
      </Field>
      <Slider
        label="Opacity"
        min={0}
        max={1}
        step={0.01}
        value={formOpacity}
        formatValue={(v) => `${Math.round(v * 100)}%`}
        onValueChange={setFormOpacity}
      />
    </Section>
  )
}
