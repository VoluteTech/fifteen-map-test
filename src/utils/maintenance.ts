import type { Bike, Coordinates } from '@/types'

export const LOW_BATTERY_THRESHOLD = 20

export interface InterventionReason {
  code: 'out_of_order' | 'low_battery'
  label: string
  icon: string
  color: 'error' | 'warning'
}

export function getInterventionReasons(bike: Bike): InterventionReason[] {
  const reasons: InterventionReason[] = []

  if (!bike.in_order) {
    reasons.push({
      code: 'out_of_order',
      label: 'Out of order',
      icon: 'mdi-wrench',
      color: 'error',
    })
  }

  if (bike.battery_level <= LOW_BATTERY_THRESHOLD) {
    reasons.push({
      code: 'low_battery',
      label: `Low battery (${bike.battery_level}%)`,
      icon: 'mdi-battery-alert',
      color: bike.battery_level <= 10 ? 'error' : 'warning',
    })
  }

  return reasons
}

export function needsIntervention(bike: Bike): boolean {
  return !bike.in_order || bike.battery_level <= LOW_BATTERY_THRESHOLD
}

/**
 * Higher score = higher urgency:
 * - Out of order adds 100
 * - Low battery adds (100 - battery_level)
 */
export function getInterventionSeverity(bike: Bike): number {
  let score = 0
  if (!bike.in_order) score += 100
  if (bike.battery_level <= LOW_BATTERY_THRESHOLD) {
    score += 100 - Math.max(0, Math.min(100, bike.battery_level))
  }
  return score
}

export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(b[1] - a[1])
  const dLng = toRad(b[0] - a[0])
  const lat1 = toRad(a[1])
  const lat2 = toRad(b[1])

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2)

  return 2 * R * Math.asin(Math.sqrt(h))
}
