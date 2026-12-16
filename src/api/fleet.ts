import {
  mockGetBikeById,
  mockGetBikes,
  mockGetStationById,
  mockGetStations,
  mockPatch,
  mockPatchStation,
  mockPost,
} from '@/mocks/api'
import type {
  Bike,
  BikeUpdatePayload,
  Station,
  StationCreatePayload,
  StationUpdatePayload,
} from '@/types'

export function fetchStations(): Promise<Station[]> {
  return mockGetStations()
}

export function fetchStationById(id: string): Promise<Station> {
  return mockGetStationById(id)
}

export function fetchBikes(): Promise<Bike[]> {
  return mockGetBikes()
}

export function fetchBikeById(id: string): Promise<Bike> {
  return mockGetBikeById(id)
}

export function updateBike(id: string, payload: BikeUpdatePayload): Promise<Bike> {
  return mockPatch(`/bikes/${encodeURIComponent(id)}`, payload as Record<string, unknown>)
}

export function createStation(payload: StationCreatePayload): Promise<Station> {
  return mockPost('/stations', { ...payload })
}

export function updateStation(id: string, payload: StationUpdatePayload): Promise<Station> {
  return mockPatchStation(`/stations/${encodeURIComponent(id)}`, { ...payload })
}
