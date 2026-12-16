import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { fetchBikes, fetchStations, updateBike } from '@/api/fleet'
import type { Bike, BikeUpdatePayload, ServiceAreaGeoJson, Station } from '@/types'
import { needsIntervention } from '@/utils/maintenance'

export interface SnackbarState {
  show: boolean
  text: string
  color: 'success' | 'error' | 'info'
}

export const useFleetStore = defineStore('fleet', () => {
  const stations = ref<Station[]>([])
  const bikes = ref<Bike[]>([])
  const serviceArea = ref<ServiceAreaGeoJson | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const filterNeedsIntervention = ref(false)
  const updatingBikeId = ref<string | null>(null)
  const snackbar = ref<SnackbarState>({
    show: false,
    text: '',
    color: 'info',
  })

  const interventionBikes = computed(() =>
    bikes.value.filter((bike) => needsIntervention(bike, serviceArea.value)),
  )

  const visibleBikes = computed(() =>
    filterNeedsIntervention.value ? interventionBikes.value : bikes.value,
  )

  function setServiceArea(area: ServiceAreaGeoJson | null): void {
    serviceArea.value = area
  }

  function showSnackbar(text: string, color: SnackbarState['color'] = 'info'): void {
    snackbar.value = { show: true, text, color }
  }

  async function loadFleet(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const [fetchedStations, fetchedBikes] = await Promise.all([
        fetchStations(),
        fetchBikes(),
      ])
      stations.value = fetchedStations
      bikes.value = fetchedBikes
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load fleet data'
    } finally {
      loading.value = false
    }
  }

  async function updateBikeOptimistic(
    id: string,
    payload: BikeUpdatePayload,
  ): Promise<Bike | null> {
    const index = bikes.value.findIndex((b) => b.id === id)
    if (index === -1) {
      showSnackbar(`Bike "${id}" not found`, 'error')
      return null
    }

    const previous = bikes.value[index]!
    const snapshot: Bike = {
      ...previous,
      coordinates: [previous.coordinates[0], previous.coordinates[1]],
    }
    const wasNeedingIntervention = needsIntervention(snapshot, serviceArea.value)

    // Optimistic update
    const optimistic: Bike = {
      ...snapshot,
      ...payload,
    }
    bikes.value = bikes.value.map((b, i) => (i === index ? optimistic : b))
    updatingBikeId.value = id

    try {
      const updated = await updateBike(id, payload)
      bikes.value = bikes.value.map((b) => (b.id === id ? updated : b))

      const stillNeedsIntervention = needsIntervention(updated, serviceArea.value)
      if (filterNeedsIntervention.value && wasNeedingIntervention && !stillNeedsIntervention) {
        showSnackbar('Bike resolved — removed from filter', 'success')
      } else if (wasNeedingIntervention && !stillNeedsIntervention) {
        showSnackbar('Bike resolved', 'success')
      } else {
        showSnackbar('Bike updated', 'success')
      }

      return updated
    } catch (err) {
      // Roll back optimistic change
      bikes.value = bikes.value.map((b) => (b.id === id ? snapshot : b))
      const message = err instanceof Error ? err.message : 'Update failed'
      showSnackbar(`Update failed: ${message}`, 'error')
      return null
    } finally {
      if (updatingBikeId.value === id) {
        updatingBikeId.value = null
      }
    }
  }

  return {
    stations,
    bikes,
    serviceArea,
    loading,
    error,
    filterNeedsIntervention,
    updatingBikeId,
    snackbar,
    interventionBikes,
    visibleBikes,
    setServiceArea,
    showSnackbar,
    loadFleet,
    updateBikeOptimistic,
  }
})
