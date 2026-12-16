<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useFleetStore } from '@/stores/fleet'
import { useMap } from '@/composables/useMap'
import { useServiceArea } from '@/composables/useServiceArea'
import type { Bike, BikeUpdatePayload, Station, StationCreatePayload } from '@/types'
import EntityPopup from '@/components/EntityPopup.vue'
import BikeEditSheet from '@/components/BikeEditSheet.vue'
import InterventionListDrawer from '@/components/InterventionListDrawer.vue'
import StationCreateSheet from '@/components/StationCreateSheet.vue'

const fleetStore = useFleetStore()
const {
  stations,
  bikes,
  visibleBikes,
  interventionBikes,
  filterNeedsIntervention,
  updatingBikeId,
  updatingStationId,
  creatingStation,
  snackbar,
  loading,
  error,
} = storeToRefs(fleetStore)

const {
  serviceArea,
  loading: serviceAreaLoading,
  error: serviceAreaError,
  loadServiceArea,
} = useServiceArea()

watch(serviceArea, (nextArea) => {
  fleetStore.setServiceArea(nextArea)
})

const mapContainer = ref<HTMLElement | null>(null)
const {
  mapError,
  selectedEntity,
  popupContainer,
  placementMode,
  draftStationCoords,
  startStationPlacement,
  cancelStationPlacement,
  flyToBike,
} = useMap(mapContainer, stations, visibleBikes, filterNeedsIntervention, serviceArea)

const listDrawerOpen = ref(false)
const editSheetOpen = ref(false)
const editingBikeId = ref<string | null>(null)
const stationToToggle = ref<Station | null>(null)
const repositioningStation = ref<Station | null>(null)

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

function toggleStationPlacement(): void {
  if (placementMode.value) {
    handleCancelPlacement()
  } else {
    repositioningStation.value = null
    startStationPlacement()
  }
}

function handleCancelPlacement(): void {
  repositioningStation.value = null
  cancelStationPlacement()
}

async function handleStationCreate(payload: StationCreatePayload): Promise<void> {
  const created = await fleetStore.createStationOptimistic(payload)
  if (created) {
    handleCancelPlacement()
  }
}

function startRepositionStation(station: Station): void {
  repositioningStation.value = station
  startStationPlacement(station.coordinates)
}

async function saveStationPosition(): Promise<void> {
  if (!repositioningStation.value || !draftStationCoords.value) return
  const targetId = repositioningStation.value.id
  const updated = await fleetStore.updateStationOptimistic(targetId, {
    coordinates: [draftStationCoords.value[0], draftStationCoords.value[1]],
  })
  if (updated) {
    handleCancelPlacement()
  }
}

function requestToggleStationClosed(station: Station): void {
  stationToToggle.value = station
}

async function confirmToggleStationClosed(): Promise<void> {
  if (!stationToToggle.value) return
  const target = stationToToggle.value
  stationToToggle.value = null
  await fleetStore.updateStationOptimistic(target.id, { closed: !target.closed })
}

onMounted(() => {
  void fleetStore.loadFleet()
  void loadServiceArea()
})
</script>

<template>
  <div class="fleet-map-wrapper">
    <v-progress-linear
      v-if="loading || serviceAreaLoading"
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

    <v-alert
      v-else-if="serviceAreaError"
      type="warning"
      variant="elevated"
      class="fleet-map-alert"
      density="compact"
      closable
    >
      Service area unavailable: {{ serviceAreaError }}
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

      <v-chip
        v-if="placementMode"
        color="primary"
        variant="flat"
        size="large"
        prepend-icon="mdi-map-marker-plus"
        closable
        @click:close="handleCancelPlacement"
      >
        {{
          repositioningStation
            ? `Drag pin or tap map to move "${repositioningStation.label}"`
            : 'Tap the map to place the station'
        }}
      </v-chip>
    </div>

    <div ref="mapContainer" class="fleet-map-canvas" />

    <Teleport v-if="popupContainer && selectedEntity" :to="popupContainer">
      <EntityPopup
        :entity="selectedEntity"
        :service-area="serviceArea"
        @edit="openEditSheet"
        @toggle-station-closed="requestToggleStationClosed"
        @reposition-station="startRepositionStation"
      />
    </Teleport>

    <v-dialog
      :model-value="stationToToggle !== null"
      max-width="400"
      @update:model-value="!$event && (stationToToggle = null)"
    >
      <v-card v-if="stationToToggle" class="pa-2">
        <v-card-title class="text-subtitle-1 font-weight-bold">
          {{ stationToToggle.closed ? 'Reopen station?' : 'Close station?' }}
        </v-card-title>
        <v-card-text class="text-body-2">
          {{
            stationToToggle.closed
              ? `Reopen "${stationToToggle.label}" so users can dock and rent bikes there?`
              : `Close "${stationToToggle.label}"? It will be marked as closed on the map.`
          }}
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="stationToToggle = null">Cancel</v-btn>
          <v-btn
            :color="stationToToggle.closed ? 'primary' : 'error'"
            variant="flat"
            :loading="updatingStationId === stationToToggle.id"
            @click="confirmToggleStationClosed"
          >
            {{ stationToToggle.closed ? 'Reopen' : 'Close station' }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <InterventionListDrawer
      v-model="listDrawerOpen"
      :bikes="interventionBikes"
      :service-area="serviceArea"
      @select="flyToBike"
    />

    <BikeEditSheet
      v-model="editSheetOpen"
      :bike="editingBike"
      :service-area="serviceArea"
      :saving="updatingBikeId !== null && updatingBikeId === editingBikeId"
      @update="handleBikeUpdate"
    />

    <StationCreateSheet
      v-if="!repositioningStation"
      :coordinates="draftStationCoords"
      :saving="creatingStation"
      :service-area="serviceArea"
      @create="handleStationCreate"
      @cancel="handleCancelPlacement"
    />

    <v-card
      v-else-if="draftStationCoords"
      class="station-reposition-card pa-4"
      elevation="8"
      rounded="lg"
    >
      <div class="d-flex align-center justify-space-between mb-3">
        <div>
          <div class="text-subtitle-1 font-weight-bold">Move {{ repositioningStation.label }}</div>
          <div class="text-caption text-medium-emphasis">
            {{ draftStationCoords[1].toFixed(5) }}, {{ draftStationCoords[0].toFixed(5) }} — drag pin or tap map
          </div>
        </div>
        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          aria-label="Cancel"
          @click="handleCancelPlacement"
        />
      </div>

      <div class="d-flex ga-2">
        <v-btn
          variant="outlined"
          size="large"
          class="flex-grow-1"
          :disabled="updatingStationId === repositioningStation.id"
          @click="handleCancelPlacement"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          size="large"
          class="flex-grow-1"
          prepend-icon="mdi-check"
          :loading="updatingStationId === repositioningStation.id"
          @click="saveStationPosition"
        >
          Save position
        </v-btn>
      </div>
    </v-card>

    <v-btn
      v-if="!draftStationCoords"
      :icon="placementMode ? 'mdi-close' : 'mdi-plus'"
      :color="placementMode ? 'error' : 'primary'"
      size="large"
      elevation="4"
      class="fleet-map-fab"
      :aria-label="placementMode ? 'Cancel station placement' : 'Add new station'"
      @click="toggleStationPlacement"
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
        <div class="d-flex align-center ga-2 mb-1">
          <v-icon icon="mdi-alert-circle" color="red-darken-2" size="small" />
          <span>Out of order / outside zone (!) or closed (X)</span>
        </div>
        <div class="d-flex align-center ga-2">
          <v-icon icon="mdi-vector-polygon" color="blue-darken-3" size="small" />
          <span>Service area</span>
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

.fleet-map-fab {
  position: absolute;
  bottom: 24px;
  right: 16px;
  z-index: 8;
}

.station-reposition-card {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  width: calc(100% - 24px);
  max-width: 460px;
  z-index: 12;
}
</style>
