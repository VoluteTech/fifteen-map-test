import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useFleetStore } from '@/stores/fleet'
import { resetMockData, setMockDelay } from '@/mocks/api'
import * as fleetApi from '@/api/fleet'
import { ApiError } from '@/types'

describe('useFleetStore maintenance workflow', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    setMockDelay(0)
    resetMockData()
    vi.restoreAllMocks()
  })

  it('resolves a bike optimistically and shows a resolved snackbar when filtered', async () => {
    const store = useFleetStore()
    await store.loadFleet()

    store.filterNeedsIntervention = true
    const brokenBike = store.interventionBikes[0]!
    expect(brokenBike).toBeDefined()

    const updated = await store.updateBikeOptimistic(brokenBike.id, {
      in_order: true,
      battery_level: 100,
    })

    expect(updated?.in_order).toBe(true)
    expect(updated?.battery_level).toBe(100)
    expect(store.visibleBikes.find((b) => b.id === brokenBike.id)).toBeUndefined()
    expect(store.snackbar.show).toBe(true)
    expect(store.snackbar.color).toBe('success')
    expect(store.snackbar.text).toContain('Bike resolved')
  })

  it('rolls back optimistic update and shows error snackbar on API failure', async () => {
    const store = useFleetStore()
    await store.loadFleet()

    const target = store.bikes[0]!
    const originalOrder = target.in_order
    const originalBattery = target.battery_level

    vi.spyOn(fleetApi, 'updateBike').mockRejectedValueOnce(new ApiError(500, 'Server error'))

    const result = await store.updateBikeOptimistic(target.id, {
      in_order: !originalOrder,
      battery_level: 100,
    })

    expect(result).toBeNull()
    const after = store.bikes.find((b) => b.id === target.id)!
    expect(after.in_order).toBe(originalOrder)
    expect(after.battery_level).toBe(originalBattery)
    expect(store.snackbar.show).toBe(true)
    expect(store.snackbar.color).toBe('error')
    expect(store.snackbar.text).toContain('Server error')
  })

  it('creates a station optimistically and updates the store', async () => {
    const store = useFleetStore()
    await store.loadFleet()
    const initialCount = store.stations.length

    const created = await store.createStationOptimistic({
      label: 'Place de la Concorde',
      coordinates: [2.3212, 48.8656],
      capacity: 24,
      closed: false,
    })

    expect(created).not.toBeNull()
    expect(created?.label).toBe('Place de la Concorde')
    expect(store.stations.length).toBe(initialCount + 1)
    expect(store.snackbar.show).toBe(true)
    expect(store.snackbar.color).toBe('success')
  })

  it('toggles a station closed state optimistically', async () => {
    const store = useFleetStore()
    await store.loadFleet()
    const target = store.stations.find((s) => !s.closed)!

    const updated = await store.updateStationOptimistic(target.id, { closed: true })
    expect(updated?.closed).toBe(true)
    expect(store.stations.find((s) => s.id === target.id)?.closed).toBe(true)
    expect(store.snackbar.text).toContain('closed')
  })
})
