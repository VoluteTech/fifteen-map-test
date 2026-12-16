import { beforeEach, describe, expect, it } from 'vitest'
import {
  mockGetBikeById,
  mockGetBikes,
  mockGetStationById,
  mockGetStations,
  mockUpdateBike,
  resetMockData,
  setMockDelay,
} from '@/mocks/api'
import { ApiError, SERVICE_STATUS } from '@/types'

describe('mock fleet API', () => {
  beforeEach(() => {
    setMockDelay(0)
    resetMockData()
  })

  it('returns stations and bikes scattered around Paris and Greater Paris', async () => {
    const stations = await mockGetStations()
    const bikes = await mockGetBikes()

    expect(stations.length).toBeGreaterThan(20)
    expect(bikes.length).toBeGreaterThan(80)

    for (const station of stations) {
      expect(station.coordinates[0]).toBeGreaterThan(2.1)
      expect(station.coordinates[0]).toBeLessThan(2.6)
      expect(station.coordinates[1]).toBeGreaterThan(48.7)
      expect(station.coordinates[1]).toBeLessThan(49.0)
      expect(station.fill).toBeLessThanOrEqual(station.capacity)
    }

    const dockedBikes = bikes.filter((b) => b.station_id !== undefined)
    const freeFloatingBikes = bikes.filter((b) => b.station_id === undefined)
    expect(dockedBikes.length).toBeGreaterThan(0)
    expect(freeFloatingBikes.length).toBeGreaterThan(0)
  })

  it('returns 404 for unknown station or bike id', async () => {
    await expect(mockGetStationById('station-unknown')).rejects.toMatchObject({
      status: 404,
    })
    await expect(mockGetBikeById('bike-unknown')).rejects.toBeInstanceOf(ApiError)
    await expect(mockGetBikeById('bike-unknown')).rejects.toMatchObject({
      status: 404,
    })
  })

  it('updates whitelisted bike fields and rejects invalid or non-whitelisted fields', async () => {
    const bikes = await mockGetBikes()
    const target = bikes[0]!

    const updated = await mockUpdateBike(target.id, {
      in_order: false,
      battery_level: 42,
      service_status: SERVICE_STATUS.BOOKED,
    })

    expect(updated.in_order).toBe(false)
    expect(updated.battery_level).toBe(42)
    expect(updated.service_status).toBe(SERVICE_STATUS.BOOKED)

    // Non-whitelisted field -> 400
    await expect(
      mockUpdateBike(target.id, { serial_number: 'HACK-001' }),
    ).rejects.toMatchObject({ status: 400 })

    // Invalid battery_level -> 400
    await expect(
      mockUpdateBike(target.id, { battery_level: 150 }),
    ).rejects.toMatchObject({ status: 400 })

    // Invalid service_status -> 400
    await expect(
      mockUpdateBike(target.id, { service_status: 99 }),
    ).rejects.toMatchObject({ status: 400 })
  })
})
