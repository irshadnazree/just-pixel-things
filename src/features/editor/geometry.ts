import type { ShapeType } from './constants.ts'

const maskCache = new Map<string, Array<Array<boolean>>>()

/**
 * Returns the cached mask for a shape type and dimensions, computing and storing it on first use.
 */
export const getCachedMask = (
  shapeType: ShapeType,
  width: number,
  height: number,
): Array<Array<boolean>> => {
  const key = `${shapeType}-${width}-${height}`

  const cached = maskCache.get(key)
  if (cached) {
    return cached
  }

  const mask = createShapeMask(shapeType, width, height)
  maskCache.set(key, mask)
  return mask
}

/**
 * Normalizes 4-digit or 8-digit hex colors to 6-digit `#RRGGBB` by stripping any alpha channel.
 * Returns other values trimmed so callers preserve existing validation behavior.
 */
export const normalizeHexColor = (color: string): string => {
  const trimmed = color.trim()
  if (/^#[0-9a-f]{8}$/i.test(trimmed)) {
    return trimmed.slice(0, 7)
  }
  if (/^#[0-9a-f]{4}$/i.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`
  }
  return trimmed
}

/**
 * Darkens a hex color by the given fraction and returns it as an rgba string with the supplied alpha.
 */
export const darkenColor = (hexColor: string, percent: number, alpha = 1): string => {
  if (!hexColor) {
    return `rgba(0,0,0,${alpha})`
  }

  let hex = hexColor.replace('#', '')
  if (hex.length === 8) {
    hex = hex.slice(0, 6)
  } else if (hex.length === 4) {
    hex = hex.slice(0, 3)
  }
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((char) => char + char)
      .join('')
  }

  const num = Number.parseInt(hex, 16)
  const r = Math.max(0, Math.floor(((num >> 16) & 0xff) * (1 - percent)))
  const g = Math.max(0, Math.floor(((num >> 8) & 0xff) * (1 - percent)))
  const b = Math.max(0, Math.floor((num & 0xff) * (1 - percent)))

  return `rgba(${r},${g},${b},${alpha})`
}

/**
 * Checks whether a point lies inside or on the boundary of an axis-aligned ellipse.
 */
export const isPointInEllipse = (
  px: number,
  py: number,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
): boolean => {
  if (radiusX <= 0 || radiusY <= 0) {
    return false
  }

  const normalizedX = (px - centerX) / radiusX
  const normalizedY = (py - centerY) / radiusY
  return normalizedX * normalizedX + normalizedY * normalizedY <= 1
}

/**
 * Builds a boolean mask grid marking cells whose centers fall inside the shape.
 */
export const createShapeMask = (
  shapeType: ShapeType,
  width: number,
  height: number,
): Array<Array<boolean>> => {
  if (width <= 0 || height <= 0) {
    return []
  }

  const mask = Array.from({ length: height }, () => Array.from({ length: width }, () => false))

  const centerX = width / 2
  const centerY = height / 2
  const radiusX = width / 2
  const radiusY = height / 2

  switch (shapeType) {
    case 'ellipse': {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (isPointInEllipse(x + 0.5, y + 0.5, centerX, centerY, radiusX, radiusY)) {
            mask[y][x] = true
          }
        }
      }
      break
    }

    case 'crescent': {
      const cutRadiusX = radiusX
      const cutRadiusY = radiusY
      const cutCenterX = centerX + radiusX * 0.5
      const cutCenterY = centerY

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const pointX = x + 0.5
          const pointY = y + 0.5
          const inMain = isPointInEllipse(pointX, pointY, centerX, centerY, radiusX, radiusY)
          const inCut = isPointInEllipse(
            pointX,
            pointY,
            cutCenterX,
            cutCenterY,
            cutRadiusX,
            cutRadiusY,
          )
          if (inMain && !inCut) {
            mask[y][x] = true
          }
        }
      }
      break
    }

    case 'box': {
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          mask[y][x] = true
        }
      }
      break
    }
  }

  return mask
}

/**
 * Checks whether a pixel sits on the outline of a shape mask.
 */
export const isOutlinePixel = (
  x: number,
  y: number,
  mask: Array<Array<boolean>>,
  shapeType: ShapeType,
  width: number,
  height: number,
): boolean => {
  if (shapeType === 'box') {
    return x === 0 || x === width - 1 || y === 0 || y === height - 1
  }

  for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
    for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
      if (nx === x && ny === y) {
        continue
      }
      if (!mask[ny]?.[nx]) {
        return true
      }
    }
  }

  if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
    return mask[y]?.[x] ?? false
  }

  return false
}
