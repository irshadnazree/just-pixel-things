import { describe, expect, it } from 'vitest'

import {
  createShapeMask,
  darkenColor,
  getCachedMask,
  isOutlinePixel,
  isPointInEllipse,
  normalizeHexColor,
} from '../geometry.ts'

const countTrue = (mask: Array<Array<boolean>>): number =>
  mask.reduce((total, row) => total + row.filter(Boolean).length, 0)

const isSubset = (subset: Array<Array<boolean>>, superset: Array<Array<boolean>>): boolean =>
  subset.every((row, y) => row.every((cell, x) => !cell || superset[y]?.[x] === true))

describe('createShapeMask', () => {
  it('fills every cell of a box with the exact height and width', () => {
    const mask = createShapeMask('box', 4, 3)
    expect(mask).toEqual([
      [true, true, true, true],
      [true, true, true, true],
      [true, true, true, true],
    ])
  })

  it('returns an empty mask when width or height is not positive', () => {
    expect(createShapeMask('box', 0, 5)).toEqual([])
    expect(createShapeMask('ellipse', 5, 0)).toEqual([])
    expect(createShapeMask('crescent', -3, 4)).toEqual([])
    expect(createShapeMask('box', 4, -2)).toEqual([])
    expect(createShapeMask('box', 0, 0)).toEqual([])
  })

  it('builds a symmetric even-sized ellipse with cleared corners and a filled center', () => {
    const mask = createShapeMask('ellipse', 10, 10)
    expect(mask).toHaveLength(10)
    expect(mask[0][0]).toBe(false)
    expect(mask[0][9]).toBe(false)
    expect(mask[9][0]).toBe(false)
    expect(mask[9][9]).toBe(false)
    expect(mask[4][4]).toBe(true)
    expect(mask[4][5]).toBe(true)
    expect(mask[5][4]).toBe(true)
    expect(mask[5][5]).toBe(true)
    expect(mask.map((row) => [...row].reverse())).toEqual(mask)
    expect([...mask].reverse()).toEqual(mask)
  })

  it('builds a symmetric odd-sized ellipse with its center filled', () => {
    const mask = createShapeMask('ellipse', 5, 5)
    expect(mask[0][0]).toBe(false)
    expect(mask[0][4]).toBe(false)
    expect(mask[4][0]).toBe(false)
    expect(mask[4][4]).toBe(false)
    expect(mask[2][2]).toBe(true)
    expect(mask[0][2]).toBe(true)
    expect(mask[2][0]).toBe(true)
    expect(mask.map((row) => [...row].reverse())).toEqual(mask)
    expect([...mask].reverse()).toEqual(mask)
  })

  it('builds a crescent as a strict subset of the same-size ellipse with the right bite removed', () => {
    const ellipse = createShapeMask('ellipse', 10, 10)
    const crescent = createShapeMask('crescent', 10, 10)
    expect(crescent).toHaveLength(10)
    expect(isSubset(crescent, ellipse)).toBe(true)
    expect(isSubset(ellipse, crescent)).toBe(false)
    expect(countTrue(crescent)).toBeLessThan(countTrue(ellipse))
    expect(ellipse[4][9]).toBe(true)
    expect(crescent[4][9]).toBe(false)
    expect(crescent[4][1]).toBe(true)
    expect(crescent[4][0]).toBe(true)
  })
})

describe('getCachedMask', () => {
  it('returns the same array reference for identical shape type and dimensions', () => {
    const first = getCachedMask('ellipse', 6, 4)
    const second = getCachedMask('ellipse', 6, 4)
    expect(second).toBe(first)
    expect(first).toEqual(createShapeMask('ellipse', 6, 4))
  })

  it('returns distinct masks for different dimensions or shape types', () => {
    const base = getCachedMask('ellipse', 8, 5)
    expect(getCachedMask('ellipse', 9, 5)).not.toBe(base)
    expect(getCachedMask('ellipse', 8, 6)).not.toBe(base)
    expect(getCachedMask('crescent', 8, 5)).not.toBe(base)
    expect(getCachedMask('box', 8, 5)).not.toBe(base)
  })
})

describe('isPointInEllipse', () => {
  it('rejects non-positive radii and accepts the center', () => {
    expect(isPointInEllipse(0, 0, 0, 0, 0, 2)).toBe(false)
    expect(isPointInEllipse(0, 0, 0, 0, 2, 0)).toBe(false)
    expect(isPointInEllipse(3, 4, 3, 4, 2, 2)).toBe(true)
    expect(isPointInEllipse(5, 4, 3, 4, 2, 2)).toBe(true)
    expect(isPointInEllipse(5.1, 4, 3, 4, 2, 2)).toBe(false)
  })
})

describe('isOutlinePixel', () => {
  it('treats the sole pixel of a 1x1 box as outline', () => {
    const mask = createShapeMask('box', 1, 1)
    expect(isOutlinePixel(0, 0, mask, 'box', 1, 1)).toBe(true)
  })

  it('marks only the perimeter of a 3x3 box', () => {
    const mask = createShapeMask('box', 3, 3)
    expect(isOutlinePixel(0, 0, mask, 'box', 3, 3)).toBe(true)
    expect(isOutlinePixel(1, 0, mask, 'box', 3, 3)).toBe(true)
    expect(isOutlinePixel(2, 0, mask, 'box', 3, 3)).toBe(true)
    expect(isOutlinePixel(0, 1, mask, 'box', 3, 3)).toBe(true)
    expect(isOutlinePixel(2, 1, mask, 'box', 3, 3)).toBe(true)
    expect(isOutlinePixel(0, 2, mask, 'box', 3, 3)).toBe(true)
    expect(isOutlinePixel(1, 2, mask, 'box', 3, 3)).toBe(true)
    expect(isOutlinePixel(2, 2, mask, 'box', 3, 3)).toBe(true)
    expect(isOutlinePixel(1, 1, mask, 'box', 3, 3)).toBe(false)
  })

  it('marks only the perimeter of a 6x4 box', () => {
    const mask = createShapeMask('box', 6, 4)
    expect(isOutlinePixel(0, 0, mask, 'box', 6, 4)).toBe(true)
    expect(isOutlinePixel(5, 0, mask, 'box', 6, 4)).toBe(true)
    expect(isOutlinePixel(0, 3, mask, 'box', 6, 4)).toBe(true)
    expect(isOutlinePixel(5, 3, mask, 'box', 6, 4)).toBe(true)
    expect(isOutlinePixel(2, 0, mask, 'box', 6, 4)).toBe(true)
    expect(isOutlinePixel(5, 1, mask, 'box', 6, 4)).toBe(true)
    expect(isOutlinePixel(0, 1, mask, 'box', 6, 4)).toBe(true)
    expect(isOutlinePixel(2, 3, mask, 'box', 6, 4)).toBe(true)
    expect(isOutlinePixel(1, 1, mask, 'box', 6, 4)).toBe(false)
    expect(isOutlinePixel(2, 2, mask, 'box', 6, 4)).toBe(false)
    expect(isOutlinePixel(4, 2, mask, 'box', 6, 4)).toBe(false)
  })

  it('distinguishes interior from boundary pixels of an ellipse', () => {
    const mask = createShapeMask('ellipse', 10, 10)
    expect(isOutlinePixel(4, 4, mask, 'ellipse', 10, 10)).toBe(false)
    expect(isOutlinePixel(3, 0, mask, 'ellipse', 10, 10)).toBe(true)
    expect(isOutlinePixel(4, 0, mask, 'ellipse', 10, 10)).toBe(true)
    expect(isOutlinePixel(0, 3, mask, 'ellipse', 10, 10)).toBe(true)
    expect(isOutlinePixel(9, 4, mask, 'ellipse', 10, 10)).toBe(true)
  })

  it('distinguishes interior from boundary pixels of a crescent', () => {
    const mask = createShapeMask('crescent', 10, 10)
    expect(isOutlinePixel(1, 4, mask, 'crescent', 10, 10)).toBe(false)
    expect(isOutlinePixel(2, 4, mask, 'crescent', 10, 10)).toBe(true)
    expect(isOutlinePixel(0, 4, mask, 'crescent', 10, 10)).toBe(true)
    expect(isOutlinePixel(3, 0, mask, 'crescent', 10, 10)).toBe(true)
  })
})

describe('darkenColor', () => {
  it('darkens a 6-digit hex color', () => {
    expect(darkenColor('#336699', 0.5)).toBe('rgba(25,51,76,1)')
    expect(darkenColor('#ffffff', 0.2)).toBe('rgba(204,204,204,1)')
  })

  it('expands and darkens a 3-digit shorthand hex color', () => {
    expect(darkenColor('#fff', 0.5)).toBe('rgba(127,127,127,1)')
    expect(darkenColor('#369', 0)).toBe('rgba(51,102,153,1)')
  })

  it('falls back to opaque black for an empty color string', () => {
    expect(darkenColor('', 0.5)).toBe('rgba(0,0,0,1)')
    expect(darkenColor('', 0.5, 0.4)).toBe('rgba(0,0,0,0.4)')
  })

  it('applies the alpha argument', () => {
    expect(darkenColor('#336699', 0.5, 0.25)).toBe('rgba(25,51,76,0.25)')
    expect(darkenColor('#ffffff', 0, 0)).toBe('rgba(255,255,255,0)')
  })

  it('ignores alpha digits in 8-digit and 4-digit hex inputs', () => {
    expect(darkenColor('#11223380', 0.3, 1)).toBe('rgba(11,23,35,1)')
    expect(darkenColor('#11223380', 0.3, 1)).toBe(darkenColor('#112233', 0.3, 1))
    expect(darkenColor('#f0a8', 0, 0.5)).toBe('rgba(255,0,170,0.5)')
  })
})

describe('normalizeHexColor', () => {
  it('strips alpha digits from 8-digit and 4-digit hex colors', () => {
    expect(normalizeHexColor('#11223380')).toBe('#112233')
    expect(normalizeHexColor('#f0a8')).toBe('#ff00aa')
    expect(normalizeHexColor('  #1845cdff  ')).toBe('#1845cd')
  })

  it('preserves 6-digit hex colors', () => {
    expect(normalizeHexColor('#1845cd')).toBe('#1845cd')
  })
})
