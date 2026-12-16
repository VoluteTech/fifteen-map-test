<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Bike, Coordinates, ServiceAreaGeoJson } from '@/types'
import {
  getInterventionReasons,
  getInterventionSeverity,
  haversineDistanceKm,
} from '@/utils/maintenance'

type SortMode = 'severity' | 'distance'

const props = defineProps<{
  modelValue: boolean
  bikes: Bike[]
  serviceArea?: ServiceAreaGeoJson | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  select: [bike: Bike]
}>()

const sortMode = ref<SortMode>('severity')
const userCoords = ref<Coordinates | null>(null)
const geoLoading = ref(false)
const geoError = ref<string | null>(null)

function requestGeolocation(): void {
  if (!navigator.geolocation) {
    geoError.value = 'Geolocation is not supported by this browser.'
    return
  }

  geoLoading.value = true
  geoError.value = null

  navigator.geolocation.getCurrentPosition(
    (position) => {
      userCoords.value = [position.coords.longitude, position.coords.latitude]
      geoLoading.value = false
    },
    (err) => {
      geoError.value = err.message || 'Location access denied.'
      geoLoading.value = false
    },
    { enableHighAccuracy: false, timeout: 8000 },
  )
}

function handleSortChange(mode: SortMode | undefined): void {
  if (!mode) return
  sortMode.value = mode
  if (mode === 'distance' && !userCoords.value) {
    requestGeolocation()
  }
}

const sortedBikes = computed(() => {
  const list = [...props.bikes]
  if (sortMode.value === 'distance' && userCoords.value) {
    const origin = userCoords.value
    return list.sort(
      (a, b) =>
        haversineDistanceKm(origin, a.coordinates) - haversineDistanceKm(origin, b.coordinates),
    )
  }
  return list.sort(
    (a, b) =>
      getInterventionSeverity(b, props.serviceArea ?? null) -
      getInterventionSeverity(a, props.serviceArea ?? null),
  )
})

function formatDistance(bike: Bike): string | null {
  if (!userCoords.value) return null
  const km = haversineDistanceKm(userCoords.value, bike.coordinates)
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`
}

function handleSelect(bike: Bike): void {
  emit('select', bike)
  emit('update:modelValue', false)
}
</script>

<template>
  <v-navigation-drawer
    :model-value="modelValue"
    temporary
    location="left"
    width="340"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="pa-3 d-flex align-center justify-space-between">
      <div>
        <div class="text-subtitle-1 font-weight-bold">Needs intervention</div>
        <div class="text-caption text-medium-emphasis">{{ bikes.length }} bikes</div>
      </div>
      <v-btn
        icon="mdi-close"
        variant="text"
        size="small"
        aria-label="Close list"
        @click="emit('update:modelValue', false)"
      />
    </div>

    <div class="px-3 pb-3">
      <v-btn-toggle
        :model-value="sortMode"
        mandatory
        density="compact"
        color="primary"
        divided
        class="w-100"
        @update:model-value="handleSortChange"
      >
        <v-btn value="severity" class="flex-grow-1" prepend-icon="mdi-alert-outline">
          Severity
        </v-btn>
        <v-btn
          value="distance"
          class="flex-grow-1"
          prepend-icon="mdi-crosshairs-gps"
          :loading="geoLoading"
        >
          Distance
        </v-btn>
      </v-btn-toggle>

      <v-alert
        v-if="sortMode === 'distance' && geoError"
        type="warning"
        density="compact"
        variant="tonal"
        class="mt-2 text-caption"
      >
        {{ geoError }} Showing by severity.
      </v-alert>
    </div>

    <v-divider />

    <v-list v-if="sortedBikes.length > 0" lines="two" density="comfortable">
      <v-list-item
        v-for="bike in sortedBikes"
        :key="bike.id"
        @click="handleSelect(bike)"
      >
        <template #title>
          <div class="d-flex align-center justify-space-between">
            <span class="font-weight-bold">Bike {{ bike.serial_number }}</span>
            <span v-if="formatDistance(bike)" class="text-caption text-medium-emphasis">
              {{ formatDistance(bike) }}
            </span>
          </div>
        </template>

        <template #subtitle>
          <div class="d-flex flex-wrap ga-1 mt-1">
            <v-chip
              v-for="reason in getInterventionReasons(bike, serviceArea ?? null)"
              :key="reason.code"
              :color="reason.color"
              size="x-small"
              variant="tonal"
              label
            >
              <v-icon :icon="reason.icon" start size="12" />
              {{ reason.label }}
            </v-chip>
          </div>
        </template>

        <template #append>
          <v-icon icon="mdi-crosshairs-gps" size="small" color="primary" />
        </template>
      </v-list-item>
    </v-list>

    <div v-else class="pa-6 text-center text-body-2 text-medium-emphasis">
      All bikes are in order and charged.
    </div>
  </v-navigation-drawer>
</template>
