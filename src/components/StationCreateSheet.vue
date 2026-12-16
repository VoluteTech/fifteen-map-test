<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Coordinates, ServiceAreaGeoJson, StationCreatePayload } from '@/types'
import { isPointInServiceArea } from '@/utils/geometry'

const props = defineProps<{
  coordinates: Coordinates | null
  saving: boolean
  serviceArea?: ServiceAreaGeoJson | null
}>()

const emit = defineEmits<{
  create: [payload: StationCreatePayload]
  cancel: []
}>()

const label = ref('')
const capacity = ref(20)
const closed = ref(false)

watch(
  () => props.coordinates,
  (next, prev) => {
    // Reset form only when starting a fresh placement
    if (next && !prev) {
      label.value = ''
      capacity.value = 20
      closed.value = false
    }
  },
)

const outsideServiceArea = computed(
  () =>
    props.coordinates !== null &&
    Boolean(props.serviceArea) &&
    !isPointInServiceArea(props.coordinates, props.serviceArea ?? null),
)

const canSubmit = computed(
  () =>
    props.coordinates !== null &&
    label.value.trim().length > 0 &&
    Number.isInteger(capacity.value) &&
    capacity.value >= 1 &&
    capacity.value <= 200,
)

function handleSubmit(): void {
  if (!props.coordinates || !canSubmit.value) return
  emit('create', {
    label: label.value.trim(),
    coordinates: [props.coordinates[0], props.coordinates[1]],
    capacity: capacity.value,
    closed: closed.value,
  })
}
</script>

<template>
  <v-card
    v-if="coordinates"
    class="station-create-card pa-4"
    elevation="8"
    rounded="lg"
  >
    <div class="d-flex align-center justify-space-between mb-2">
      <div>
        <div class="text-subtitle-1 font-weight-bold">New station</div>
        <div class="text-caption text-medium-emphasis">
          {{ coordinates[1].toFixed(5) }}, {{ coordinates[0].toFixed(5) }} — drag pin or tap map to move
        </div>
      </div>
      <v-btn
        icon="mdi-close"
        variant="text"
        size="small"
        aria-label="Cancel"
        @click="emit('cancel')"
      />
    </div>

    <v-alert
      v-if="outsideServiceArea"
      type="warning"
      density="compact"
      variant="tonal"
      class="mb-3 text-caption"
    >
      This position is outside the service area.
    </v-alert>

    <v-text-field
      v-model="label"
      label="Station name"
      placeholder="e.g. Place de la Concorde"
      variant="outlined"
      density="comfortable"
      hide-details="auto"
      class="mb-3"
    />

    <div class="mb-2">
      <div class="d-flex align-center justify-space-between mb-1">
        <span class="text-body-2 font-weight-medium">Capacity</span>
        <span class="text-body-2 font-weight-bold">{{ capacity }} bikes</span>
      </div>
      <v-slider
        v-model="capacity"
        :min="1"
        :max="60"
        :step="1"
        color="primary"
        thumb-label
        hide-details
      />
    </div>

    <v-switch
      v-model="closed"
      :label="closed ? 'Closed' : 'Open'"
      color="error"
      density="comfortable"
      hide-details
      class="mb-3"
    />

    <div class="d-flex ga-2">
      <v-btn
        variant="outlined"
        size="large"
        class="flex-grow-1"
        :disabled="saving"
        @click="emit('cancel')"
      >
        Cancel
      </v-btn>
      <v-btn
        color="primary"
        size="large"
        class="flex-grow-1"
        prepend-icon="mdi-plus"
        :loading="saving"
        :disabled="!canSubmit"
        @click="handleSubmit"
      >
        Create station
      </v-btn>
    </div>
  </v-card>
</template>

<style scoped>
.station-create-card {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 24px);
  max-width: 460px;
  z-index: 12;
}
</style>
