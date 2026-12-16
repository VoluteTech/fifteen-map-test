import {
  ApiError,
  SERVICE_STATUS,
  type Bike,
  type BikeUpdatePayload,
  type ServiceStatus,
  type Station,
} from '@/types'
import { generateMockFleetData } from './data'

const ALLOWED_BIKE_UPDATE_FIELDS = new Set<keyof BikeUpdatePayload>([
  'in_order',
  'battery_level',
  'service_status',
])

const VALID_SERVICE_STATUSES = new Set<number>(Object.values(SERVICE_STATUS))

let state = generateMockFleetData()
let mockDelayMs = 150

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function cloneBike(bike: Bike): Bike {
  return {
    ...bike,
    coordinates: [bike.coordinates[0], bike.coordinates[1]],
  }
}

function cloneStation(station: Station): Station {
  return {
    ...station,
    coordinates: [station.coordinates[0], station.coordinates[1]],
  }
}

export function setMockDelay(ms: number): void {
  mockDelayMs = Math.max(0, ms)
}

export function resetMockData(seed?: number): void {
  state = generateMockFleetData(seed)
}

export async function mockGetStations(): Promise<Station[]> {
  await delay(mockDelayMs)
  return state.stations.map(cloneStation)
}

export async function mockGetStationById(id: string): Promise<Station> {
  await delay(mockDelayMs)
  const station = state.stations.find((s) => s.id === id)
  if (!station) {
    throw new ApiError(404, `Station "${id}" not found`)
  }
  return cloneStation(station)
}

export async function mockGetBikes(): Promise<Bike[]> {
  await delay(mockDelayMs)
  return state.bikes.map(cloneBike)
}

export async function mockGetBikeById(id: string): Promise<Bike> {
  await delay(mockDelayMs)
  const bike = state.bikes.find((b) => b.id === id)
  if (!bike) {
    throw new ApiError(404, `Bike "${id}" not found`)
  }
  return cloneBike(bike)
}

export async function mockUpdateBike(
  id: string,
  payload: Record<string, unknown>,
): Promise<Bike> {
  await delay(mockDelayMs)

  const index = state.bikes.findIndex((b) => b.id === id)
  if (index === -1) {
    throw new ApiError(404, `Bike "${id}" not found`)
  }

  const keys = Object.keys(payload)
  if (keys.length === 0) {
    throw new ApiError(400, 'Update payload must contain at least one field')
  }

  for (const key of keys) {
    if (!ALLOWED_BIKE_UPDATE_FIELDS.has(key as keyof BikeUpdatePayload)) {
      throw new ApiError(400, `Field "${key}" is not updatable`)
    }
  }

  const validated: BikeUpdatePayload = {}

  if ('in_order' in payload) {
    if (typeof payload.in_order !== 'boolean') {
      throw new ApiError(400, 'Field "in_order" must be a boolean')
    }
    validated.in_order = payload.in_order
  }

  if ('battery_level' in payload) {
    if (
      typeof payload.battery_level !== 'number' ||
      !Number.isFinite(payload.battery_level) ||
      payload.battery_level < 0 ||
      payload.battery_level > 100
    ) {
      throw new ApiError(400, 'Field "battery_level" must be a number between 0 and 100')
    }
    validated.battery_level = payload.battery_level
  }

  if ('service_status' in payload) {
    if (
      typeof payload.service_status !== 'number' ||
      !VALID_SERVICE_STATUSES.has(payload.service_status)
    ) {
      throw new ApiError(400, 'Field "service_status" must be 1 (free), 2 (booked), or 3 (in use)')
    }
    validated.service_status = payload.service_status as ServiceStatus
  }

  const existing = state.bikes[index]!
  const updated: Bike = {
    ...existing,
    ...validated,
  }
  state.bikes[index] = updated

  return cloneBike(updated)
}

const PATCH_BIKE_ROUTE = /^\/bikes\/([^/]+)$/
const PATCH_STATION_ROUTE = /^\/stations\/([^/]+)$/

export async function mockUpdateStation(
  id: string,
  payload: Record<string, unknown>,
): Promise<Station> {
  await delay(mockDelayMs)

  const index = state.stations.findIndex((s) => s.id === id)
  if (index === -1) {
    throw new ApiError(404, `Station "${id}" not found`)
  }

  const keys = Object.keys(payload)
  if (keys.length === 0) {
    throw new ApiError(400, 'Update payload must contain at least one field')
  }

  const allowedFields = new Set(['closed', 'coordinates'])
  for (const key of keys) {
    if (!allowedFields.has(key)) {
      throw new ApiError(400, `Field "${key}" is not updatable`)
    }
  }

  const existing = state.stations[index]!
  const updated: Station = {
    ...existing,
    coordinates: [existing.coordinates[0], existing.coordinates[1]],
  }

  if ('closed' in payload) {
    if (typeof payload.closed !== 'boolean') {
      throw new ApiError(400, 'Field "closed" must be a boolean')
    }
    updated.closed = payload.closed
  }

  if ('coordinates' in payload) {
    const coords = payload.coordinates
    if (
      !Array.isArray(coords) ||
      coords.length !== 2 ||
      typeof coords[0] !== 'number' ||
      typeof coords[1] !== 'number' ||
      !Number.isFinite(coords[0]) ||
      !Number.isFinite(coords[1]) ||
      coords[0] < -180 ||
      coords[0] > 180 ||
      coords[1] < -90 ||
      coords[1] > 90
    ) {
      throw new ApiError(400, 'Field "coordinates" must be a valid [lng, lat] pair')
    }
    updated.coordinates = [Number(coords[0].toFixed(6)), Number(coords[1].toFixed(6))]
  }

  state.stations[index] = updated
  return cloneStation(updated)
}

export async function mockPatch(
  path: string,
  payload: Record<string, unknown>,
): Promise<Bike> {
  const match = PATCH_BIKE_ROUTE.exec(path)
  if (!match?.[1]) {
    throw new ApiError(404, `Route "PATCH ${path}" not found`)
  }
  return mockUpdateBike(decodeURIComponent(match[1]), payload)
}

export async function mockPatchStation(
  path: string,
  payload: Record<string, unknown>,
): Promise<Station> {
  const match = PATCH_STATION_ROUTE.exec(path)
  if (!match?.[1]) {
    throw new ApiError(404, `Route "PATCH ${path}" not found`)
  }
  return mockUpdateStation(decodeURIComponent(match[1]), payload)
}

export async function mockCreateStation(payload: Record<string, unknown>): Promise<Station> {
  await delay(mockDelayMs)

  const label = typeof payload.label === 'string' ? payload.label.trim() : ''
  if (!label) {
    throw new ApiError(400, 'Field "label" must be a non-empty string')
  }

  const coords = payload.coordinates
  if (
    !Array.isArray(coords) ||
    coords.length !== 2 ||
    typeof coords[0] !== 'number' ||
    typeof coords[1] !== 'number' ||
    !Number.isFinite(coords[0]) ||
    !Number.isFinite(coords[1]) ||
    coords[0] < -180 ||
    coords[0] > 180 ||
    coords[1] < -90 ||
    coords[1] > 90
  ) {
    throw new ApiError(400, 'Field "coordinates" must be a valid [lng, lat] pair')
  }

  const capacity = payload.capacity
  if (
    typeof capacity !== 'number' ||
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 200
  ) {
    throw new ApiError(400, 'Field "capacity" must be an integer between 1 and 200')
  }

  if (typeof payload.closed !== 'boolean') {
    throw new ApiError(400, 'Field "closed" must be a boolean')
  }

  const nextNum = state.stations.length + 1
  const created: Station = {
    id: `station-${String(nextNum).padStart(3, '0')}`,
    label,
    coordinates: [Number(coords[0].toFixed(6)), Number(coords[1].toFixed(6))],
    fill: 0,
    capacity,
    closed: payload.closed,
  }

  state.stations.push(created)
  return cloneStation(created)
}

export async function mockPost(
  path: string,
  payload: Record<string, unknown>,
): Promise<Station> {
  if (path !== '/stations') {
    throw new ApiError(404, `Route "POST ${path}" not found`)
  }
  return mockCreateStation(payload)
}
