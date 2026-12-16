import { describe, expect, it } from 'vitest'
import type { ServiceAreaGeoJson } from '@/types'
import { isPointInServiceArea } from '@/utils/geometry'

const SQUARE_AREA: ServiceAreaGeoJson = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Test Zone' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [2.0, 48.0],
            [3.0, 48.0],
            [3.0, 49.0],
            [2.0, 49.0],
            [2.0, 48.0],
          ],
        ],
      },
    },
  ],
}

describe('isPointInServiceArea', () => {
  it('returns true for points inside the polygon and false for points outside', () => {
    expect(isPointInServiceArea([2.5, 48.5], SQUARE_AREA)).toBe(true)
    expect(isPointInServiceArea([1.5, 48.5], SQUARE_AREA)).toBe(false)
    expect(isPointInServiceArea([2.5, 49.5], SQUARE_AREA)).toBe(false)
  })

  it('returns true when serviceArea is null (graceful fallback)', () => {
    expect(isPointInServiceArea([0, 0], null)).toBe(true)
  })

  it('excludes points inside polygon holes', () => {
    const withHole: ServiceAreaGeoJson = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: null,
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [0, 0],
                [10, 0],
                [10, 10],
                [0, 10],
                [0, 0],
              ],
              [
                [4, 4],
                [6, 4],
                [6, 6],
                [4, 6],
                [4, 4],
              ],
            ],
          },
        },
      ],
    }

    expect(isPointInServiceArea([2, 2], withHole)).toBe(true)
    expect(isPointInServiceArea([5, 5], withHole)).toBe(false)
  })
})
