import type { Coordinates } from './entities'

export type LinearRing = Coordinates[]

export interface PolygonGeometry {
  type: 'Polygon'
  coordinates: LinearRing[]
}

export interface MultiPolygonGeometry {
  type: 'MultiPolygon'
  coordinates: LinearRing[][]
}

export type ServiceAreaGeometry = PolygonGeometry | MultiPolygonGeometry

export interface ServiceAreaFeature {
  type: 'Feature'
  id?: string | number
  geometry: ServiceAreaGeometry
  properties: Record<string, unknown> | null
}

export interface ServiceAreaGeoJson {
  type: 'FeatureCollection'
  features: ServiceAreaFeature[]
}
