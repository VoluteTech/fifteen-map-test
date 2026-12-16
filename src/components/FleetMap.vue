<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useFleetStore } from '@/stores/fleet'
import { useMap } from '@/composables/useMap'
import EntityPopup from '@/components/EntityPopup.vue'

const fleetStore = useFleetStore()
const { stations, bikes, loading, error } = storeToRefs(fleetStore)

const mapContainer = ref<HTMLElement | null>(null)
const { mapError, selectedEntity, popupContainer } = useMap(mapContainer, stations, bikes)

onMounted(() => {
  void fleetStore.loadFleet()
})
</script>

<template>
  <div class="fleet-map-wrapper">
    <v-progress-linear
      v-if="loading"
      indeterminate
      color="primary"
      class="fleet-map-progress"
    />

    <v-alert
      v-if="error || mapError"
      type="error"
      variant="elevated"
      class="fleet-map-alert"
      density="comfortable"
    >
      {{ error ?? mapError }}
    </v-alert>

    <div ref="mapContainer" class="fleet-map-canvas" />

    <Teleport v-if="popupContainer && selectedEntity" :to="popupContainer">
      <EntityPopup :entity="selectedEntity" />
    </Teleport>

    <v-card class="fleet-map-legend" elevation="2" density="compact">
      <v-card-text class="pa-2 text-caption">
        <div class="d-flex align-center ga-2 mb-1">
          <v-icon icon="mdi-ev-station" color="blue-darken-3" size="small" />
          <span>Station ({{ stations.length }})</span>
        </div>
        <div class="d-flex align-center ga-2 mb-1">
          <v-icon icon="mdi-bicycle" color="green-darken-3" size="small" />
          <span>Bike — Free / Booked / In use ({{ bikes.length }})</span>
        </div>
        <div class="d-flex align-center ga-2">
          <v-icon icon="mdi-alert-circle" color="red-darken-2" size="small" />
          <span>Out of order (!) or closed (X)</span>
        </div>
      </v-card-text>
    </v-card>
  </div>
</template>

<style scoped>
.fleet-map-wrapper {
  position: relative;
  width: 100%;
  height: 100dvh;
}

.fleet-map-canvas {
  width: 100%;
  height: 100%;
}

.fleet-map-progress {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 10;
}

.fleet-map-alert {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px;
  z-index: 10;
  max-width: 520px;
}

.fleet-map-legend {
  position: absolute;
  bottom: 24px;
  left: 12px;
  z-index: 5;
}
</style>
