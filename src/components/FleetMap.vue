<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useFleetStore } from '@/stores/fleet'
import { useMap } from '@/composables/useMap'
import type { Bike, BikeUpdatePayload } from '@/types'
import EntityPopup from '@/components/EntityPopup.vue'
import BikeEditSheet from '@/components/BikeEditSheet.vue'
import InterventionListDrawer from '@/components/InterventionListDrawer.vue'

const fleetStore = useFleetStore()
const {
  stations,
  bikes,
  visibleBikes,
  interventionBikes,
  filterNeedsIntervention,
  updatingBikeId,
  snackbar,
  loading,
  error,
} = storeToRefs(fleetStore)

const mapContainer = ref<HTMLElement | null>(null)
const { mapError, selectedEntity, popupContainer, flyToBike } = useMap(
  mapContainer,
  stations,
  visibleBikes,
  filterNeedsIntervention,
)

const listDrawerOpen = ref(false)
const editSheetOpen = ref(false)
const editingBikeId = ref<string | null>(null)

const editingBike = computed<Bike | null>(() =>
  editingBikeId.value ? (bikes.value.find((b) => b.id === editingBikeId.value) ?? null) : null,
)

function openEditSheet(bike: Bike): void {
  editingBikeId.value = bike.id
  editSheetOpen.value = true
}

async function handleBikeUpdate(payload: BikeUpdatePayload): Promise<void> {
  if (!editingBikeId.value) return
  const updated = await fleetStore.updateBikeOptimistic(editingBikeId.value, payload)
  if (updated) {
    editSheetOpen.value = false
  }
}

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

    <div class="fleet-map-controls d-flex align-center ga-2">
      <v-chip
        :color="filterNeedsIntervention ? 'error' : 'surface'"
        :variant="filterNeedsIntervention ? 'flat' : 'elevated'"
        size="large"
        prepend-icon="mdi-wrench"
        @click="filterNeedsIntervention = !filterNeedsIntervention"
      >
        Needs intervention ({{ interventionBikes.length }})
      </v-chip>

      <v-btn
        variant="elevated"
        color="surface"
        size="default"
        prepend-icon="mdi-format-list-bulleted"
        @click="listDrawerOpen = true"
      >
        List
      </v-btn>
    </div>

    <div ref="mapContainer" class="fleet-map-canvas" />

    <Teleport v-if="popupContainer && selectedEntity" :to="popupContainer">
      <EntityPopup :entity="selectedEntity" @edit="openEditSheet" />
    </Teleport>

    <InterventionListDrawer
      v-model="listDrawerOpen"
      :bikes="interventionBikes"
      @select="flyToBike"
    />

    <BikeEditSheet
      v-model="editSheetOpen"
      :bike="editingBike"
      :saving="updatingBikeId !== null && updatingBikeId === editingBikeId"
      @update="handleBikeUpdate"
    />

    <v-snackbar
      v-model="snackbar.show"
      :color="snackbar.color"
      location="bottom"
      :timeout="3500"
    >
      {{ snackbar.text }}
    </v-snackbar>

    <v-card class="fleet-map-legend" elevation="2" density="compact">
      <v-card-text class="pa-2 text-caption">
        <div class="d-flex align-center ga-2 mb-1">
          <v-icon icon="mdi-ev-station" color="blue-darken-3" size="small" />
          <span>Station ({{ stations.length }})</span>
        </div>
        <div class="d-flex align-center ga-2 mb-1">
          <v-icon icon="mdi-bicycle" color="green-darken-3" size="small" />
          <span>Bike — Free / Booked / In use ({{ visibleBikes.length }})</span>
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

.fleet-map-controls {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 6;
  max-width: calc(100% - 64px);
  flex-wrap: wrap;
}

.fleet-map-alert {
  position: absolute;
  top: 64px;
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
