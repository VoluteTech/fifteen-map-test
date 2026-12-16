import type { Coordinates, LinearRing, ServiceAreaGeoJson } from '@/types'

function isPointInRing(point: Coordinates, ring: LinearRing): boolean {
  const [x, y] = point
  let inside = false

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!
    const [xj, yj] = ring[j]!

    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (intersects) inside = !inside
  }

  return inside
}

function isPointInPolygonRings(point: Coordinates, rings: LinearRing[]): boolean {
  const outer = rings[0]
  if (!outer || !isPointInRing(point, outer)) return false

  // Exclude points inside polygon holes
  for (let i = 1; i < rings.length; i++) {
    const hole = rings[i]
    if (hole && isPointInRing(point, hole)) return false
  }

  return true
}

export function isPointInServiceArea(
  point: Coordinates,
  serviceArea: ServiceAreaGeoJson | null,
): boolean {
  if (!serviceArea || serviceArea.features.length === 0) return true

  for (const feature of serviceArea.features) {
    const { geometry } = feature
    if (geometry.type === 'Polygon') {
      if (isPointInPolygonRings(point, geometry.coordinates)) return true
    } else if (geometry.type === 'MultiPolygon') {
      for (const polygon of geometry.coordinates) {
        if (isPointInPolygonRings(point, polygon)) return true
      }
    }
  }

  return false
}
