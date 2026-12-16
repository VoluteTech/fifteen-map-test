import { computed, ref } from 'vue'
import { acceptHMRUpdate, defineStore } from 'pinia'
import { createStation, fetchBikes, fetchStations, updateBike, updateStation } from '@/api/fleet'
import type {
  Bike,
  BikeUpdatePayload,
  ServiceAreaGeoJson,
  Station,
  StationCreatePayload,
  StationUpdatePayload,
} from '@/types'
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
  const updatingStationId = ref<string | null>(null)
  const creatingStation = ref(false)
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

  async function createStationOptimistic(payload: StationCreatePayload): Promise<Station | null> {
    const tempId = `temp-station-${Date.now()}`
    const optimistic: Station = {
      id: tempId,
      label: payload.label.trim(),
      coordinates: [payload.coordinates[0], payload.coordinates[1]],
      fill: 0,
      capacity: payload.capacity,
      closed: payload.closed,
    }

    stations.value = [...stations.value, optimistic]
    creatingStation.value = true

    try {
      const created = await createStation(payload)
      stations.value = stations.value.map((s) => (s.id === tempId ? created : s))
      showSnackbar(`Station "${created.label}" created`, 'success')
      return created
    } catch (err) {
      stations.value = stations.value.filter((s) => s.id !== tempId)
      const message = err instanceof Error ? err.message : 'Failed to create station'
      showSnackbar(`Creation failed: ${message}`, 'error')
      return null
    } finally {
      creatingStation.value = false
    }
  }

  async function updateStationOptimistic(
    id: string,
    payload: StationUpdatePayload,
  ): Promise<Station | null> {
    const index = stations.value.findIndex((s) => s.id === id)
    if (index === -1) {
      showSnackbar(`Station "${id}" not found`, 'error')
      return null
    }

    const previous = stations.value[index]!
    const snapshot: Station = {
      ...previous,
      coordinates: [previous.coordinates[0], previous.coordinates[1]],
    }

    const optimistic: Station = {
      ...snapshot,
      ...payload,
    }
    stations.value = stations.value.map((s, i) => (i === index ? optimistic : s))
    updatingStationId.value = id

    try {
      const updated = await updateStation(id, payload)
      stations.value = stations.value.map((s) => (s.id === id ? updated : s))
      if ('coordinates' in payload) {
        showSnackbar(`Station "${updated.label}" position updated`, 'success')
      } else {
        showSnackbar(
          updated.closed
            ? `Station "${updated.label}" closed`
            : `Station "${updated.label}" reopened`,
          'success',
        )
      }
      return updated
    } catch (err) {
      stations.value = stations.value.map((s) => (s.id === id ? snapshot : s))
      const message = err instanceof Error ? err.message : 'Update failed'
      showSnackbar(`Update failed: ${message}`, 'error')
      return null
    } finally {
      if (updatingStationId.value === id) {
        updatingStationId.value = null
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
    updatingStationId,
    creatingStation,
    snackbar,
    interventionBikes,
    visibleBikes,
    setServiceArea,
    showSnackbar,
    loadFleet,
    updateBikeOptimistic,
    createStationOptimistic,
    updateStationOptimistic,
  }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useFleetStore, import.meta.hot))
}
