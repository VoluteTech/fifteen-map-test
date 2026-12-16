import { ApiError, type ServiceAreaGeoJson } from '@/types'

export const SERVICE_AREA_URL =
  'https://storage.googleapis.com/strapi_test_dev/web-tech-test-2026/area.geojson'

export async function fetchServiceArea(): Promise<ServiceAreaGeoJson> {
  const response = await fetch(SERVICE_AREA_URL)
  if (!response.ok) {
    throw new ApiError(response.status, `Failed to load service area (${response.status})`)
  }
  const data = (await response.json()) as ServiceAreaGeoJson
  if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
    throw new ApiError(500, 'Invalid service area GeoJSON format')
  }
  return data
}
