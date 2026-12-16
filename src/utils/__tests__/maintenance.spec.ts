import { describe, expect, it } from 'vitest'
import { SERVICE_STATUS, type Bike } from '@/types'
import {
  getInterventionReasons,
  getInterventionSeverity,
  haversineDistanceKm,
  needsIntervention,
} from '@/utils/maintenance'

function makeBike(overrides: Partial<Bike> = {}): Bike {
  return {
    id: 'bike-1',
    serial_number: 'PAR-0001',
    coordinates: [2.3522, 48.8566],
    in_order: true,
    service_status: SERVICE_STATUS.FREE,
    battery_level: 80,
    station_id: undefined,
    ...overrides,
  }
}

describe('maintenance utils', () => {
  it('identifies bikes needing intervention', () => {
    expect(needsIntervention(makeBike())).toBe(false)
    expect(needsIntervention(makeBike({ in_order: false }))).toBe(true)
    expect(needsIntervention(makeBike({ battery_level: 20 }))).toBe(true)
    expect(needsIntervention(makeBike({ battery_level: 21 }))).toBe(false)
  })

  it('returns structured reasons for out-of-order and low-battery bikes', () => {
    const both = makeBike({ in_order: false, battery_level: 8 })
    const reasons = getInterventionReasons(both)
    expect(reasons.map((r) => r.code)).toEqual(['out_of_order', 'low_battery'])
    expect(reasons[1]?.color).toBe('error')

    const healthy = makeBike()
    expect(getInterventionReasons(healthy)).toEqual([])
  })

  it('ranks severity: broken + low battery > broken > low battery > healthy', () => {
    const brokenAndLow = makeBike({ in_order: false, battery_level: 10 })
    const brokenOnly = makeBike({ in_order: false, battery_level: 90 })
    const lowOnly = makeBike({ in_order: true, battery_level: 15 })
    const healthy = makeBike()

    expect(getInterventionSeverity(brokenAndLow)).toBeGreaterThan(
      getInterventionSeverity(brokenOnly),
    )
    expect(getInterventionSeverity(brokenOnly)).toBeGreaterThan(getInterventionSeverity(lowOnly))
    expect(getInterventionSeverity(lowOnly)).toBeGreaterThan(getInterventionSeverity(healthy))
  })

  it('calculates haversine distance between Paris landmarks', () => {
    // Châtelet to Gare du Nord is roughly ~2.5 km
    const dist = haversineDistanceKm([2.347, 48.8584], [2.3553, 48.8809])
    expect(dist).toBeGreaterThan(2.0)
    expect(dist).toBeLessThan(3.0)
  })
})
