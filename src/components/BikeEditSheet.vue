<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Bike, BikeUpdatePayload, ServiceAreaGeoJson } from '@/types'
import { getInterventionReasons } from '@/utils/maintenance'

const props = defineProps<{
  modelValue: boolean
  bike: Bike | null
  saving: boolean
  serviceArea?: ServiceAreaGeoJson | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  update: [payload: BikeUpdatePayload]
}>()

const batteryDraft = ref(100)

watch(
  () => props.bike,
  (nextBike) => {
    if (nextBike) {
      batteryDraft.value = Math.round(nextBike.battery_level)
    }
  },
  { immediate: true },
)

const reasons = computed(() =>
  props.bike ? getInterventionReasons(props.bike, props.serviceArea ?? null) : [],
)

const batteryChanged = computed(
  () => props.bike !== null && batteryDraft.value !== Math.round(props.bike.battery_level),
)

function handleToggleOrder(): void {
  if (!props.bike) return
  emit('update', { in_order: !props.bike.in_order })
}

function handleBatteryReplaced(): void {
  if (!props.bike) return
  batteryDraft.value = 100
  emit('update', { battery_level: 100 })
}

function handleSaveBattery(): void {
  if (!props.bike) return
  emit('update', { battery_level: batteryDraft.value })
}
</script>

<template>
  <v-bottom-sheet
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card v-if="bike" class="pa-4 mx-auto" max-width="520" rounded="t-lg">
      <div class="d-flex align-center justify-space-between mb-3">
        <div>
          <div class="text-h6 font-weight-bold">Bike {{ bike.serial_number }}</div>
          <div class="text-caption text-medium-emphasis">Maintenance actions</div>
        </div>
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close"
          @click="emit('update:modelValue', false)"
        />
      </div>

      <div v-if="reasons.length > 0" class="d-flex flex-wrap ga-2 mb-4">
        <v-chip
          v-for="reason in reasons"
          :key="reason.code"
          :color="reason.color"
          size="small"
          variant="tonal"
          label
        >
          <v-icon :icon="reason.icon" start size="16" />
          {{ reason.label }}
        </v-chip>
      </div>

      <div class="d-flex flex-column ga-3 mb-5">
        <v-btn
          :color="bike.in_order ? 'error' : 'success'"
          :prepend-icon="bike.in_order ? 'mdi-alert-circle' : 'mdi-check-circle'"
          :loading="saving"
          size="large"
          block
          @click="handleToggleOrder"
        >
          {{ bike.in_order ? 'Flag as broken' : 'Mark repaired' }}
        </v-btn>

        <v-btn
          color="primary"
          prepend-icon="mdi-battery-charging-100"
          :loading="saving"
          :disabled="bike.battery_level >= 100"
          size="large"
          block
          @click="handleBatteryReplaced"
        >
          Battery replaced (100%)
        </v-btn>
      </div>

      <v-divider class="mb-4" />

      <div>
        <div class="d-flex align-center justify-space-between mb-1">
          <span class="text-body-2 font-weight-medium">Custom battery level</span>
          <span class="text-body-2 font-weight-bold">{{ batteryDraft }}%</span>
        </div>

        <v-slider
          v-model="batteryDraft"
          :min="0"
          :max="100"
          :step="1"
          color="primary"
          thumb-label
          hide-details
          class="mb-3"
        />

        <v-btn
          variant="tonal"
          color="primary"
          size="large"
          block
          :loading="saving"
          :disabled="!batteryChanged"
          @click="handleSaveBattery"
        >
          Set battery to {{ batteryDraft }}%
        </v-btn>
      </div>
    </v-card>
  </v-bottom-sheet>
</template>
