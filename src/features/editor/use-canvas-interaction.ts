import { useCallback, useEffect, useRef, useState } from 'react'

import {
  DOUBLE_CLICK_DELAY,
  DRAG_THRESHOLD,
  MAX_ZOOM,
  MIN_ZOOM,
  SNAP_THRESHOLD_SCREEN,
} from './constants'
import type { CanvasCursor, ShapeData, SnappingGuide } from './constants'

interface UseCanvasInteractionProps {
  shapes: Array<ShapeData>
  selectedShapeId: number | null
  onShapeSelect: (id: number | null) => void
  onShapeMove: (id: number, position: { x: number; y: number }) => void
  initialZoom?: number
  initialCanvasOffset?: { x: number; y: number }
  onViewChange?: (zoom: number, offset: { x: number; y: number }) => void
}

interface CanvasInteractionState {
  zoom: number
  canvasOffset: { x: number; y: number }
  isDraggingShape: boolean
  isPanning: boolean
  snappingGuides: Array<SnappingGuide>
  isPointerDown: boolean
  hasMoved: boolean
  isSpacePressed: boolean
  visualDragPosition: { x: number; y: number } | null
}

interface TouchState {
  lastTouchDistance: number
  initialZoom: number
  initialOffset: { x: number; y: number }
  lastPinchTime: number
  pinchVelocity: number
  velocityHistory: Array<{ distance: number; time: number }>
}

interface SnapResult {
  position: { x: number; y: number }
  guides: Array<SnappingGuide>
}

interface FitViewResult {
  zoom: number
  offset: { x: number; y: number }
}

const VIEW_FIT_PADDING = 50

const NON_TEXT_INPUT_TYPES = new Set([
  'range',
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'color',
])

const isTypingTarget = (target: EventTarget | null): boolean => {
  if (target === null || !('tagName' in target)) {
    return false
  }
  const element = target as HTMLElement
  if (element.isContentEditable) {
    return true
  }
  const tagName = element.tagName.toLowerCase()
  if (tagName === 'textarea' || tagName === 'select') {
    return true
  }
  if (tagName === 'input') {
    return !NON_TEXT_INPUT_TYPES.has((element as HTMLInputElement).type.toLowerCase())
  }
  return false
}

const blurActiveTypingTarget = (): void => {
  const activeElement = document.activeElement
  if (activeElement !== null && isTypingTarget(activeElement)) {
    const htmlElement = activeElement as HTMLElement
    htmlElement.blur()
  }
}

const getTouchDistance = (touches: TouchList): number => {
  if (touches.length < 2) {
    return 0
  }
  const dx = touches[0].clientX - touches[1].clientX
  const dy = touches[0].clientY - touches[1].clientY
  return Math.sqrt(dx * dx + dy * dy)
}

const getTouchCenter = (touches: TouchList): { x: number; y: number } => {
  if (touches.length === 1) {
    return { x: touches[0].clientX, y: touches[0].clientY }
  }
  const x = (touches[0].clientX + touches[1].clientX) / 2
  const y = (touches[0].clientY + touches[1].clientY) / 2
  return { x, y }
}

const getCanvasCursor = (isPanning: boolean, isDraggingShape: boolean): CanvasCursor => {
  if (isPanning) {
    return 'grabbing'
  }
  if (isDraggingShape) {
    return 'move'
  }
  return 'grab'
}

const computeSnappingGuides = (
  shapes: Array<ShapeData>,
  selectedShapeId: number,
  movingShape: ShapeData,
  tentativePosition: { x: number; y: number },
  snapThresholdWorld: number,
): SnapResult => {
  const position = { ...tentativePosition }
  const guides: Array<SnappingGuide> = []
  let currentDraggedCenterX = position.x + movingShape.width / 2

  for (const otherShape of shapes) {
    if (otherShape.id === selectedShapeId) {
      continue
    }

    const otherCenterX = otherShape.position.x + otherShape.width / 2
    const otherCenterY = otherShape.position.y + otherShape.height / 2

    if (Math.abs(currentDraggedCenterX - otherCenterX) < snapThresholdWorld) {
      position.x = otherCenterX - movingShape.width / 2
      currentDraggedCenterX = position.x + movingShape.width / 2
      guides.push({
        id: `v-${otherShape.id}`,
        type: 'V',
        x: otherCenterX,
        startY: Math.min(position.y, otherShape.position.y),
        endY: Math.max(position.y + movingShape.height, otherShape.position.y + otherShape.height),
      })
    }

    const currentDraggedCenterY = position.y + movingShape.height / 2
    if (Math.abs(currentDraggedCenterY - otherCenterY) < snapThresholdWorld) {
      position.y = otherCenterY - movingShape.height / 2
      guides.push({
        id: `h-${otherShape.id}`,
        type: 'H',
        y: otherCenterY,
        startX: Math.min(position.x, otherShape.position.x),
        endX: Math.max(position.x + movingShape.width, otherShape.position.x + otherShape.width),
      })
    }
  }

  return { position, guides }
}

const computeFitView = (
  shapes: Array<ShapeData>,
  viewportSize: { width: number; height: number } | null,
): FitViewResult => {
  if (shapes.length === 0 || !viewportSize) {
    return { zoom: 10, offset: { x: 0, y: 0 } }
  }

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
  if (worldW <= 0 || worldH <= 0) {
    return { zoom: 10, offset: { x: 0, y: 0 } }
  }

  const viewportW = viewportSize.width
  const viewportH = viewportSize.height
  const availableW = Math.max(1, viewportW - 2 * VIEW_FIT_PADDING)
  const availableH = Math.max(1, viewportH - 2 * VIEW_FIT_PADDING)
  const zoomToFitW = availableW / worldW
  const zoomToFitH = availableH / worldH
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(zoomToFitW, zoomToFitH)))

  const worldCenterX = (minX + maxX) / 2
  const worldCenterY = (minY + maxY) / 2
  const viewportCenterX = viewportW / 2
  const viewportCenterY = viewportH / 2

  return {
    zoom,
    offset: {
      x: viewportCenterX - worldCenterX * zoom,
      y: viewportCenterY - worldCenterY * zoom,
    },
  }
}

/**
 * Manages canvas panning, zooming, shape dragging, snapping, and viewport cursor state.
 */
export const useCanvasInteraction = ({
  shapes,
  selectedShapeId,
  onShapeSelect,
  onShapeMove,
  initialZoom = 10,
  initialCanvasOffset = { x: 0, y: 0 },
  onViewChange,
}: UseCanvasInteractionProps) => {
  const [state, setState] = useState<CanvasInteractionState>(() => ({
    zoom: initialZoom,
    canvasOffset: initialCanvasOffset,
    isDraggingShape: false,
    isPanning: false,
    snappingGuides: [],
    isPointerDown: false,
    hasMoved: false,
    isSpacePressed: false,
    visualDragPosition: null,
  }))

  const pointerStartPosRef = useRef({ x: 0, y: 0 })
  const isPointerOverCanvasRef = useRef(false)
  const lastClickTimeRef = useRef(0)
  const touchStateRef = useRef<TouchState>({
    lastTouchDistance: 0,
    initialZoom: 10,
    initialOffset: { x: 0, y: 0 },
    lastPinchTime: 0,
    pinchVelocity: 0,
    velocityHistory: [],
  })

  const dragShapeStartOffsetRef = useRef({ x: 0, y: 0 })
  const panStartRef = useRef({ x: 0, y: 0 })
  const viewportContainerRef = useRef<HTMLDivElement>(null)
  const zoomAnimationRef = useRef<number | null>(null)

  const dragPositionRef = useRef<{ x: number; y: number } | null>(null)
  const dragRafRef = useRef<number | null>(null)

  const zoomRef = useRef(state.zoom)
  const canvasOffsetRef = useRef(state.canvasOffset)

  useEffect(() => {
    zoomRef.current = state.zoom
    canvasOffsetRef.current = state.canvasOffset
  }, [state.zoom, state.canvasOffset])

  const updateState = useCallback((updates: Partial<CanvasInteractionState>) => {
    setState((prev) => ({ ...prev, ...updates }))
  }, [])

  const resetView = useCallback(() => {
    const container = viewportContainerRef.current
    const { zoom: newZoom, offset: newOffset } = computeFitView(
      shapes,
      container ? container.getBoundingClientRect() : null,
    )

    setState((prev) => ({
      ...prev,
      zoom: newZoom,
      canvasOffset: newOffset,
      isDraggingShape: false,
      isPanning: false,
      snappingGuides: [],
      isPointerDown: false,
      hasMoved: false,
      isSpacePressed: false,
      visualDragPosition: null,
    }))
  }, [shapes])

  const smoothZoom = useCallback(
    (targetZoom: number, mouseX: number, mouseY: number, duration: number = 100) => {
      if (zoomAnimationRef.current) {
        cancelAnimationFrame(zoomAnimationRef.current)
      }

      const startZoom = zoomRef.current
      const startOffset = { ...canvasOffsetRef.current }
      const startTime = performance.now()

      const animate = (currentTime: number) => {
        const elapsed = currentTime - startTime
        const progress = Math.min(elapsed / duration, 1)
        const eased = 1 - Math.pow(1 - progress, 2)
        const currentZoom = startZoom + (targetZoom - startZoom) * eased
        const worldX = (mouseX - startOffset.x) / startZoom
        const worldY = (mouseY - startOffset.y) / startZoom
        const newOffset = {
          x: mouseX - worldX * currentZoom,
          y: mouseY - worldY * currentZoom,
        }

        updateState({
          zoom: currentZoom,
          canvasOffset: newOffset,
        })

        if (progress < 1) {
          zoomAnimationRef.current = requestAnimationFrame(animate)
        } else {
          zoomAnimationRef.current = null
        }
      }

      zoomAnimationRef.current = requestAnimationFrame(animate)
    },
    [updateState],
  )

  useEffect(() => {
    const container = viewportContainerRef.current
    if (!container) {
      return
    }

    const handlePointerEnter = () => {
      isPointerOverCanvasRef.current = true
    }
    const handlePointerMoveOver = () => {
      isPointerOverCanvasRef.current = true
    }
    const handlePointerLeave = () => {
      isPointerOverCanvasRef.current = false
    }

    container.addEventListener('pointerenter', handlePointerEnter)
    container.addEventListener('pointermove', handlePointerMoveOver)
    container.addEventListener('pointerleave', handlePointerLeave)

    return () => {
      container.removeEventListener('pointerenter', handlePointerEnter)
      container.removeEventListener('pointermove', handlePointerMoveOver)
      container.removeEventListener('pointerleave', handlePointerLeave)
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || state.isSpacePressed) {
        return
      }
      if (isTypingTarget(e.target) && !isPointerOverCanvasRef.current) {
        return
      }
      e.preventDefault()
      updateState({ isSpacePressed: true })
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !state.isSpacePressed) {
        return
      }
      e.preventDefault()
      updateState({ isSpacePressed: false })
    }

    const handleWindowBlur = () => {
      if (state.isSpacePressed) {
        updateState({ isSpacePressed: false })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleWindowBlur)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleWindowBlur)
    }
  }, [state.isSpacePressed, updateState])

  const hitTest = useCallback(
    (mouseXWorld: number, mouseYWorld: number): ShapeData | null => {
      for (let i = shapes.length - 1; i >= 0; i--) {
        const shape = shapes[i]
        const localX = mouseXWorld - shape.position.x
        const localY = mouseYWorld - shape.position.y

        if (localX >= 0 && localX < shape.width && localY >= 0 && localY < shape.height) {
          return shape
        }
      }
      return null
    },
    [shapes],
  )

  const handlePointerDown = useCallback(
    (e: MouseEvent | TouchEvent) => {
      if (!viewportContainerRef.current) {
        return
      }

      blurActiveTypingTarget()

      e.preventDefault()

      const currentTime = Date.now()
      const isDoubleClick = currentTime - lastClickTimeRef.current < DOUBLE_CLICK_DELAY
      lastClickTimeRef.current = currentTime

      if ('touches' in e) {
        const touchCenter = getTouchCenter(e.touches)
        pointerStartPosRef.current = { x: touchCenter.x, y: touchCenter.y }

        if (e.touches.length === 2) {
          touchStateRef.current = {
            lastTouchDistance: 0,
            initialZoom: state.zoom,
            initialOffset: state.canvasOffset,
            lastPinchTime: currentTime,
            pinchVelocity: 0,
            velocityHistory: [],
          }
          updateState({
            isPanning: true,
            isPointerDown: true,
            hasMoved: false,
          })
          return
        }
      } else {
        pointerStartPosRef.current = { x: e.clientX, y: e.clientY }
      }

      updateState({ isPointerDown: true, hasMoved: false })

      if (isDoubleClick && !('touches' in e)) {
        const { left, top } = viewportContainerRef.current.getBoundingClientRect()
        const centerX = e.clientX - left
        const centerY = e.clientY - top
        const newZoom = Math.min(MAX_ZOOM, state.zoom * 3)
        smoothZoom(newZoom, centerX, centerY, 80)
        return
      }

      const shouldForcePan = state.isSpacePressed
      const { left, top } = viewportContainerRef.current.getBoundingClientRect()
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
      const mouseXWorld = (clientX - left - state.canvasOffset.x) / state.zoom
      const mouseYWorld = (clientY - top - state.canvasOffset.y) / state.zoom

      const hitShape = hitTest(mouseXWorld, mouseYWorld)

      if (hitShape && !shouldForcePan) {
        onShapeSelect(hitShape.id)
        dragShapeStartOffsetRef.current = {
          x: mouseXWorld - hitShape.position.x,
          y: mouseYWorld - hitShape.position.y,
        }
      } else {
        updateState({ isPanning: true })
        panStartRef.current = { x: clientX, y: clientY }
      }
    },
    [
      state.canvasOffset,
      state.zoom,
      state.isSpacePressed,
      hitTest,
      onShapeSelect,
      updateState,
      smoothZoom,
    ],
  )

  const handlePointerMove = useCallback(
    (e: MouseEvent | TouchEvent) => {
      if (!state.isPointerDown || !viewportContainerRef.current) {
        return
      }

      e.preventDefault()

      let clientX: number
      let clientY: number

      if ('touches' in e) {
        if (e.touches.length === 2) {
          const touchCenter = getTouchCenter(e.touches)
          const currentDistance = getTouchDistance(e.touches)
          const currentTime = performance.now()

          if (touchStateRef.current.lastTouchDistance > 0) {
            const distanceChange = currentDistance - touchStateRef.current.lastTouchDistance
            const timeChange = currentTime - touchStateRef.current.lastPinchTime

            if (timeChange > 0) {
              const instantVelocity = distanceChange / timeChange
              const newVelocityHistory = [
                ...touchStateRef.current.velocityHistory,
                { distance: currentDistance, time: currentTime },
              ].slice(-5)

              let smoothedVelocity = instantVelocity
              if (newVelocityHistory.length >= 2) {
                const firstSample = newVelocityHistory[0]
                const lastSample = newVelocityHistory.at(-1)
                if (firstSample && lastSample) {
                  const totalDistanceChange = lastSample.distance - firstSample.distance
                  const totalTimeChange = lastSample.time - firstSample.time

                  if (totalTimeChange > 0) {
                    smoothedVelocity = totalDistanceChange / totalTimeChange
                  }
                }
              }

              const velocityScale = 0.2
              const maxVelocityEffect = 1.5
              const velocityZoomDelta = Math.max(
                -maxVelocityEffect,
                Math.min(maxVelocityEffect, smoothedVelocity * velocityScale),
              )

              const distanceRatio = currentDistance / touchStateRef.current.lastTouchDistance
              const distanceZoomDelta = (distanceRatio - 1) * 8.0
              const finalZoomDelta = velocityZoomDelta + distanceZoomDelta
              const newZoom = Math.max(
                MIN_ZOOM,
                Math.min(MAX_ZOOM, state.zoom * (1 + finalZoomDelta)),
              )

              const { left, top } = viewportContainerRef.current.getBoundingClientRect()
              const centerX = touchCenter.x - left
              const centerY = touchCenter.y - top
              const worldX = (centerX - state.canvasOffset.x) / state.zoom
              const worldY = (centerY - state.canvasOffset.y) / state.zoom

              updateState({
                canvasOffset: {
                  x: centerX - worldX * newZoom,
                  y: centerY - worldY * newZoom,
                },
                zoom: newZoom,
                hasMoved: true,
              })

              touchStateRef.current = {
                ...touchStateRef.current,
                lastTouchDistance: currentDistance,
                lastPinchTime: currentTime,
                pinchVelocity: smoothedVelocity,
                velocityHistory: newVelocityHistory,
              }
            }
          } else {
            touchStateRef.current = {
              ...touchStateRef.current,
              lastTouchDistance: currentDistance,
              lastPinchTime: currentTime,
              velocityHistory: [{ distance: currentDistance, time: currentTime }],
            }
          }
          return
        }
        const touchCenter = getTouchCenter(e.touches)
        clientX = touchCenter.x
        clientY = touchCenter.y
      } else {
        clientX = e.clientX
        clientY = e.clientY
      }

      const deltaX = clientX - pointerStartPosRef.current.x
      const deltaY = clientY - pointerStartPosRef.current.y
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY)

      if (distance > DRAG_THRESHOLD) {
        updateState({ hasMoved: true })
      }

      const shouldPan = state.isPanning || state.isSpacePressed

      if (selectedShapeId && !shouldPan) {
        if (distance > DRAG_THRESHOLD) {
          updateState({ isDraggingShape: true })

          const currentMovingShape = shapes.find((s) => s.id === selectedShapeId)
          if (!currentMovingShape) {
            return
          }

          const { left, top } = viewportContainerRef.current.getBoundingClientRect()
          const mouseXWorld = (clientX - left - state.canvasOffset.x) / state.zoom
          const mouseYWorld = (clientY - top - state.canvasOffset.y) / state.zoom

          const tentativePos = {
            x: mouseXWorld - dragShapeStartOffsetRef.current.x,
            y: mouseYWorld - dragShapeStartOffsetRef.current.y,
          }

          const snapThresholdWorld = SNAP_THRESHOLD_SCREEN / state.zoom
          const { position: snappedPosition, guides: activeGuides } = computeSnappingGuides(
            shapes,
            selectedShapeId,
            currentMovingShape,
            tentativePos,
            snapThresholdWorld,
          )

          updateState({ snappingGuides: activeGuides })

          const finalPos = {
            x: Math.round(snappedPosition.x),
            y: Math.round(snappedPosition.y),
          }

          dragPositionRef.current = finalPos

          if (!dragRafRef.current) {
            dragRafRef.current = requestAnimationFrame(() => {
              dragRafRef.current = null
              if (dragPositionRef.current) {
                updateState({ visualDragPosition: dragPositionRef.current })
              }
            })
          }
        }
      } else if (shouldPan && state.hasMoved) {
        const dx = clientX - panStartRef.current.x
        const dy = clientY - panStartRef.current.y
        updateState({
          canvasOffset: {
            x: state.canvasOffset.x + dx,
            y: state.canvasOffset.y + dy,
          },
        })
        panStartRef.current = { x: clientX, y: clientY }
      }
    },
    [state, selectedShapeId, shapes, updateState],
  )

  const handlePointerUp = useCallback(() => {
    if (state.isDraggingShape && selectedShapeId && dragPositionRef.current) {
      onShapeMove(selectedShapeId, dragPositionRef.current)
      dragPositionRef.current = null
    }

    if (dragRafRef.current) {
      cancelAnimationFrame(dragRafRef.current)
      dragRafRef.current = null
    }

    if (!state.hasMoved && !selectedShapeId) {
      onShapeSelect(null)
    }

    updateState({
      isPointerDown: false,
      isPanning: false,
      isDraggingShape: false,
      snappingGuides: [],
      hasMoved: false,
      visualDragPosition: null,
    })
    touchStateRef.current = {
      ...touchStateRef.current,
      lastTouchDistance: 0,
      pinchVelocity: 0,
      velocityHistory: [],
    }
  }, [
    state.hasMoved,
    state.isDraggingShape,
    selectedShapeId,
    onShapeSelect,
    onShapeMove,
    updateState,
  ])

  const handleWheelZoomInternal = useCallback(
    (e: WheelEvent) => {
      if (!viewportContainerRef.current) {
        return
      }

      e.preventDefault()
      e.stopPropagation()

      const { left, top } = viewportContainerRef.current.getBoundingClientRect()
      const mouseX = e.clientX - left
      const mouseY = e.clientY - top
      const isPinchGesture = e.ctrlKey
      const isTrackpadScroll = e.shiftKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)
      const shouldZoom = !isTrackpadScroll

      if (isPinchGesture && shouldZoom) {
        const zoomDelta = -e.deltaY * 0.02
        const zoomFactor = Math.pow(1.15, zoomDelta)
        const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.zoom * zoomFactor))
        const worldX = (mouseX - state.canvasOffset.x) / state.zoom
        const worldY = (mouseY - state.canvasOffset.y) / state.zoom

        updateState({
          canvasOffset: {
            x: mouseX - worldX * newZoom,
            y: mouseY - worldY * newZoom,
          },
          zoom: newZoom,
        })
      } else if (isTrackpadScroll) {
        updateState({
          canvasOffset: {
            x: state.canvasOffset.x - e.deltaX,
            y: state.canvasOffset.y - e.deltaY,
          },
        })
      } else if (shouldZoom) {
        const zoomDelta = e.deltaY < 0 ? 1.0 : -1.0
        const zoomFactor = Math.pow(1.2, zoomDelta)
        const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, state.zoom * zoomFactor))
        const worldX = (mouseX - state.canvasOffset.x) / state.zoom
        const worldY = (mouseY - state.canvasOffset.y) / state.zoom

        updateState({
          canvasOffset: {
            x: mouseX - worldX * newZoom,
            y: mouseY - worldY * newZoom,
          },
          zoom: newZoom,
        })
      }
    },
    [state.zoom, state.canvasOffset, updateState],
  )

  const handleGestureStart = useCallback((e: Event) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleGestureChange = useCallback((e: Event) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleGestureEnd = useCallback((e: Event) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  useEffect(() => {
    const container = viewportContainerRef.current
    if (!container) {
      return
    }

    // WARNING: Safari gesture events are non-standard and must be prevented to block page zoom.
    container.addEventListener('gesturestart', handleGestureStart, {
      passive: false,
    })
    container.addEventListener('gesturechange', handleGestureChange, {
      passive: false,
    })
    container.addEventListener('gestureend', handleGestureEnd, {
      passive: false,
    })

    return () => {
      container.removeEventListener('gesturestart', handleGestureStart)
      container.removeEventListener('gesturechange', handleGestureChange)
      container.removeEventListener('gestureend', handleGestureEnd)
    }
  }, [handleGestureStart, handleGestureChange, handleGestureEnd])

  useEffect(() => {
    if (!state.isPointerDown) {
      return
    }

    const handleMouseMove = (e: MouseEvent) => handlePointerMove(e)
    const handleTouchMove = (e: TouchEvent) => {
      e.preventDefault()
      handlePointerMove(e)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handlePointerUp)
    // WARNING: passive: false is required so touchmove can prevent native scrolling.
    document.addEventListener('touchmove', handleTouchMove, {
      passive: false,
    })
    document.addEventListener('touchend', handlePointerUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handlePointerUp)
      document.removeEventListener('touchmove', handleTouchMove)
      document.removeEventListener('touchend', handlePointerUp)
    }
  }, [state.isPointerDown, handlePointerMove, handlePointerUp])

  useEffect(() => {
    return () => {
      if (zoomAnimationRef.current) {
        cancelAnimationFrame(zoomAnimationRef.current)
      }
      if (dragRafRef.current) {
        cancelAnimationFrame(dragRafRef.current)
      }
    }
  }, [])

  useEffect(() => {
    const container = viewportContainerRef.current
    if (!container) {
      return
    }

    // WARNING: passive: false is required so wheel can prevent native page zoom.
    container.addEventListener('wheel', handleWheelZoomInternal, { passive: false })

    return () => {
      container.removeEventListener('wheel', handleWheelZoomInternal)
    }
  }, [handleWheelZoomInternal])

  const prevZoomRef = useRef(state.zoom)
  const prevOffsetRef = useRef(state.canvasOffset)

  useEffect(() => {
    const zoomChanged = state.zoom !== prevZoomRef.current
    const offsetChanged =
      state.canvasOffset.x !== prevOffsetRef.current.x ||
      state.canvasOffset.y !== prevOffsetRef.current.y

    if ((zoomChanged || offsetChanged) && onViewChange) {
      onViewChange(state.zoom, state.canvasOffset)
    }

    prevZoomRef.current = state.zoom
    prevOffsetRef.current = state.canvasOffset
  }, [state.zoom, state.canvasOffset, onViewChange])

  const cursor: CanvasCursor = getCanvasCursor(state.isPanning, state.isDraggingShape)

  return {
    ...state,
    cursor,
    viewportContainerRef,
    handlePointerDown,
    resetView,
  }
}
