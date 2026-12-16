<script setup lang="ts">
import { computed } from 'vue'
import {
  SERVICE_STATUS_LABELS,
  type Bike,
  type PopupEntity,
  type ServiceAreaGeoJson,
  type Station,
} from '@/types'
import { getInterventionReasons } from '@/utils/maintenance'
import { isPointInServiceArea } from '@/utils/geometry'

const props = defineProps<{
  entity: PopupEntity
  serviceArea?: ServiceAreaGeoJson | null
}>()

const emit = defineEmits<{
  edit: [bike: Bike]
  toggleStationClosed: [station: Station]
  repositionStation: [station: Station]
}>()

const interventionReasons = computed(() =>
  props.entity.type === 'bike'
    ? getInterventionReasons(props.entity.bike, props.serviceArea ?? null)
    : [],
)

const stationOutsideArea = computed(
  () =>
    props.entity.type === 'station' &&
    Boolean(props.serviceArea) &&
    !isPointInServiceArea(props.entity.station.coordinates, props.serviceArea ?? null),
)

const bikeBattery = computed(() => {
  if (props.entity.type !== 'bike') return 0
  return Math.max(0, Math.min(100, Math.round(props.entity.bike.battery_level)))
})

const batteryColor = computed(() => {
  if (bikeBattery.value <= 20) return 'error'
  if (bikeBattery.value <= 50) return 'warning'
  return 'success'
})

const bikeLocation = computed(() => {
  if (props.entity.type !== 'bike') return ''
  if (props.entity.stationLabel) return `Station: ${props.entity.stationLabel}`
  if (props.entity.bike.station_id) return `Station: ${props.entity.bike.station_id}`
  return 'Free-floating'
})

const formattedCoordinates = computed(() => {
  const [lng, lat] =
    props.entity.type === 'bike'
      ? props.entity.bike.coordinates
      : props.entity.station.coordinates
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
})
</script>

<template>
  <div class="entity-popup text-body-2">
    <template v-if="entity.type === 'bike'">
      <div class="d-flex align-center justify-space-between ga-2 mb-2">
        <span class="text-subtitle-2 font-weight-bold">
          Bike {{ entity.bike.serial_number }}
        </span>
        <v-chip
          :color="entity.bike.in_order ? 'success' : 'error'"
          size="x-small"
          variant="tonal"
          label
        >
          <v-icon
            :icon="entity.bike.in_order ? 'mdi-check-circle' : 'mdi-alert-circle'"
            start
            size="12"
          />
          {{ entity.bike.in_order ? 'In order' : 'Out of order' }}
        </v-chip>
      </div>

      <div v-if="interventionReasons.length > 0" class="d-flex flex-wrap ga-1 mb-2">
        <v-chip
          v-for="reason in interventionReasons"
          :key="reason.code"
          :color="reason.color"
          size="x-small"
          variant="flat"
          label
        >
          <v-icon :icon="reason.icon" start size="12" />
          {{ reason.label }}
        </v-chip>
      </div>

      <div class="mb-2">
        <span class="font-weight-medium">Status:</span>
        {{ SERVICE_STATUS_LABELS[entity.bike.service_status] }}
      </div>

      <div class="mb-2">
        <div class="d-flex align-center justify-space-between mb-1">
          <span class="font-weight-medium">Battery</span>
          <span>{{ bikeBattery }}%{{ bikeBattery <= 20 ? ' (Low)' : '' }}</span>
        </div>
        <v-progress-linear
          :model-value="bikeBattery"
          :color="batteryColor"
          height="8"
          rounded
          aria-label="Battery level"
        />
      </div>

      <div class="mb-1">
        <span class="font-weight-medium">Location:</span>
        {{ bikeLocation }}
      </div>

      <div class="text-caption text-grey-darken-1 mb-2">
        {{ formattedCoordinates }}
      </div>

      <v-btn
        color="primary"
        variant="flat"
        size="small"
        block
        prepend-icon="mdi-wrench"
        @click="emit('edit', entity.bike)"
      >
        Edit
      </v-btn>
    </template>

    <template v-else>
      <div class="d-flex align-center justify-space-between ga-2 mb-2">
        <span class="text-subtitle-2 font-weight-bold">
          {{ entity.station.label }}
        </span>
        <v-chip
          :color="entity.station.closed ? 'error' : 'primary'"
          size="x-small"
          variant="tonal"
          label
        >
          <v-icon
            :icon="entity.station.closed ? 'mdi-close-circle' : 'mdi-ev-station'"
            start
            size="12"
          />
          {{ entity.station.closed ? 'Closed' : 'Open' }}
        </v-chip>
      </div>

      <div v-if="stationOutsideArea" class="mb-2">
        <v-chip color="warning" size="x-small" variant="flat" label>
          <v-icon icon="mdi-map-marker-off" start size="12" />
          Outside service area
        </v-chip>
      </div>

      <div class="mb-1">
        <span class="font-weight-medium">Occupancy:</span>
        {{ entity.station.fill }} / {{ entity.station.capacity }} bikes
      </div>

      <div class="text-caption text-grey-darken-1 mb-2">
        {{ formattedCoordinates }}
      </div>

      <v-divider class="mb-2" />

      <v-switch
        :model-value="entity.station.closed"
        label="Status"
        color="error"
        density="compact"
        hide-details
        class="mb-2"
        @update:model-value="emit('toggleStationClosed', entity.station)"
      />

      <v-btn
        color="primary"
        variant="tonal"
        size="small"
        block
        prepend-icon="mdi-map-marker-outline"
        @click="emit('repositionStation', entity.station)"
      >
        Change position
      </v-btn>
    </template>
  </div>
</template>

<style scoped>
.entity-popup {
  min-width: 210px;
  color: #212121;
}
</style>
