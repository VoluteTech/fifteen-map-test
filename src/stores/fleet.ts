import { ref } from 'vue'
import { defineStore } from 'pinia'
import { fetchBikes, fetchStations } from '@/api/fleet'
import type { Bike, Station } from '@/types'

export const useFleetStore = defineStore('fleet', () => {
  const stations = ref<Station[]>([])
  const bikes = ref<Bike[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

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

  return {
    stations,
    bikes,
    loading,
    error,
    loadFleet,
  }
})
