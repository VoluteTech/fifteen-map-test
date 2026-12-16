import { ref } from 'vue'
import { fetchServiceArea } from '@/api/serviceArea'
import type { ServiceAreaGeoJson } from '@/types'

export function useServiceArea() {
  const serviceArea = ref<ServiceAreaGeoJson | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function loadServiceArea(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      serviceArea.value = await fetchServiceArea()
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Failed to load service area'
    } finally {
      loading.value = false
    }
  }

  return {
    serviceArea,
    loading,
    error,
    loadServiceArea,
  }
}
