import { onMounted, onUnmounted, ref, shallowRef, watch, type Ref } from 'vue'
import mapboxgl, {
  type CircleLayerSpecification,
  type GeoJSONSource,
  type Map as MapboxMap,
  type Marker,
  type Popup,
  type SymbolLayerSpecification,
} from 'mapbox-gl'
import type { Bike, Coordinates, PopupEntity, ServiceAreaGeoJson, Station } from '@/types'
import { isPointInServiceArea } from '@/utils/geometry'

interface PointFeatureCollection {
  type: 'FeatureCollection'
  features: Array<{
    type: 'Feature'
    id: string
    geometry: {
      type: 'Point'
      coordinates: Coordinates
    }
    properties: Record<string, string | number | boolean | null>
  }>
}

const PARIS_CENTER: Coordinates = [2.3522, 48.8566]
const INITIAL_ZOOM = 11.5
const MAP_STYLE = 'mapbox://styles/mapbox/streets-v12'

const SERVICE_AREA_SOURCE_ID = 'service-area-source'
const STATIONS_SOURCE_ID = 'stations-source'
const BIKES_SOURCE_ID = 'bikes-source'

const EMPTY_SERVICE_AREA: ServiceAreaGeoJson = {
  type: 'FeatureCollection',
  features: [],
}

function stationsToGeoJson(stations: Station[]): PointFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: stations.map((station) => ({
      type: 'Feature',
      id: station.id,
      geometry: {
        type: 'Point',
        coordinates: station.coordinates,
      },
      properties: {
        id: station.id,
        label: station.label,
        fill: station.fill,
        capacity: station.capacity,
        closed: station.closed,
        badge: station.closed ? 'X' : `${station.fill}/${station.capacity}`,
      },
    })),
  }
}

function bikesToGeoJson(
  bikes: Bike[],
  serviceArea: ServiceAreaGeoJson | null,
): PointFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: bikes.map((bike) => {
      const outsideArea = serviceArea !== null && !isPointInServiceArea(bike.coordinates, serviceArea)
      const hasAlert = !bike.in_order || outsideArea
      return {
        type: 'Feature',
        id: bike.id,
        geometry: {
          type: 'Point',
          coordinates: bike.coordinates,
        },
        properties: {
          id: bike.id,
          serial_number: bike.serial_number,
          in_order: bike.in_order,
          outside_area: outsideArea,
          has_alert: hasAlert,
          service_status: bike.service_status,
          battery_level: bike.battery_level,
          station_id: bike.station_id ?? null,
          docked: Boolean(bike.station_id),
          badge: hasAlert ? '!' : '',
        },
      }
    }),
  }
}

export function useMap(
  containerRef: Ref<HTMLElement | null>,
  stations: Ref<Station[]>,
  bikes: Ref<Bike[]>,
  filterActive?: Ref<boolean>,
  serviceArea?: Ref<ServiceAreaGeoJson | null>,
) {
  const map = shallowRef<MapboxMap | null>(null)
  const mapReady = ref(false)
  const mapError = ref<string | null>(null)
  const selectedEntity = ref<PopupEntity | null>(null)
  const popupContainer = ref<HTMLElement | null>(null)
  const placementMode = ref(false)
  const draftStationCoords = ref<Coordinates | null>(null)
  let activePopup: Popup | null = null
  let draftMarker: Marker | null = null

  function clearDraftMarker(): void {
    draftMarker?.remove()
    draftMarker = null
  }

  function setDraftMarker(instance: MapboxMap, coords: Coordinates): void {
    draftStationCoords.value = coords
    if (draftMarker) {
      draftMarker.setLngLat(coords)
      return
    }
    const marker = new mapboxgl.Marker({ color: '#1565C0', draggable: true })
      .setLngLat(coords)
      .addTo(instance)

    marker.on('dragend', () => {
      const lngLat = marker.getLngLat()
      draftStationCoords.value = [
        Number(lngLat.lng.toFixed(6)),
        Number(lngLat.lat.toFixed(6)),
      ]
    })

    draftMarker = marker
  }

  function startStationPlacement(initialCoords?: Coordinates): void {
    closePopup()
    placementMode.value = true
    if (map.value) {
      map.value.getCanvas().style.cursor = 'crosshair'
      if (initialCoords) {
        setDraftMarker(map.value, [initialCoords[0], initialCoords[1]])
      }
    }
  }

  function cancelStationPlacement(): void {
    placementMode.value = false
    draftStationCoords.value = null
    clearDraftMarker()
    if (map.value) {
      map.value.getCanvas().style.cursor = ''
    }
  }

  function closePopup(): void {
    selectedEntity.value = null
    popupContainer.value = null
    if (activePopup) {
      activePopup.remove()
      activePopup = null
    }
  }

  function openEntityPopup(
    instance: MapboxMap,
    coordinates: Coordinates,
    entity: PopupEntity,
    offset: number,
  ): void {
    closePopup()

    const container = document.createElement('div')
    popupContainer.value = container
    selectedEntity.value = entity

    const popup = new mapboxgl.Popup({ offset, maxWidth: '300px' })
      .setLngLat(coordinates)
      .setDOMContent(container)
      .addTo(instance)

    popup.on('close', () => {
      if (popupContainer.value === container) {
        popupContainer.value = null
        selectedEntity.value = null
      }
      if (activePopup === popup) {
        activePopup = null
      }
    })

    activePopup = popup
  }

  function syncSources(): void {
    const instance = map.value
    if (!instance || !mapReady.value) return

    const areaSource = instance.getSource(SERVICE_AREA_SOURCE_ID) as GeoJSONSource | undefined
    areaSource?.setData(serviceArea?.value ?? EMPTY_SERVICE_AREA)

    const stationsSource = instance.getSource(STATIONS_SOURCE_ID) as GeoJSONSource | undefined
    stationsSource?.setData(stationsToGeoJson(stations.value))

    const bikesSource = instance.getSource(BIKES_SOURCE_ID) as GeoJSONSource | undefined
    bikesSource?.setData(bikesToGeoJson(bikes.value, serviceArea?.value ?? null))
  }

  function addFleetLayers(instance: MapboxMap): void {
    instance.addSource(SERVICE_AREA_SOURCE_ID, {
      type: 'geojson',
      data: serviceArea?.value ?? EMPTY_SERVICE_AREA,
    })

    instance.addLayer({
      id: 'service-area-fill',
      type: 'fill',
      source: SERVICE_AREA_SOURCE_ID,
      paint: {
        'fill-color': '#1565C0',
        'fill-opacity': 0.08,
      },
    })

    instance.addLayer({
      id: 'service-area-outline',
      type: 'line',
      source: SERVICE_AREA_SOURCE_ID,
      paint: {
        'line-color': '#1565C0',
        'line-width': 2,
        'line-dasharray': [4, 2],
      },
    })

    instance.addSource(STATIONS_SOURCE_ID, {
      type: 'geojson',
      data: stationsToGeoJson(stations.value),
    })

    instance.addSource(BIKES_SOURCE_ID, {
      type: 'geojson',
      data: bikesToGeoJson(bikes.value, serviceArea?.value ?? null),
    })

    const bikeCirclePaint: CircleLayerSpecification['paint'] = {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 5, 14, 8],
      'circle-color': [
        'match',
        ['get', 'service_status'],
        1,
        '#2E7D32', // Free
        2,
        '#EF6C00', // Booked
        3,
        '#6A1B9A', // In use
        '#757575',
      ],
      'circle-stroke-width': ['case', ['get', 'has_alert'], 2.5, 1.5],
      'circle-stroke-color': ['case', ['get', 'has_alert'], '#D32F2F', '#FFFFFF'],
    }

    const bikeAlertLayout: SymbolLayerSpecification['layout'] = {
      'text-field': ['get', 'badge'],
      'text-size': 10,
      'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
      'text-allow-overlap': true,
    }

    // Free-floating bikes: always visible, rendered below stations so station counts stay readable
    instance.addLayer({
      id: 'bikes-free-circle',
      type: 'circle',
      source: BIKES_SOURCE_ID,
      filter: ['!', ['get', 'docked']],
      paint: bikeCirclePaint,
    })

    instance.addLayer({
      id: 'bikes-free-alert',
      type: 'symbol',
      source: BIKES_SOURCE_ID,
      filter: ['!', ['get', 'docked']],
      layout: bikeAlertLayout,
      paint: { 'text-color': '#FFFFFF' },
    })

    // Stations: larger markers with fill/capacity or X (closed) badge
    instance.addLayer({
      id: 'stations-circle',
      type: 'circle',
      source: STATIONS_SOURCE_ID,
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 12, 14, 16],
        'circle-color': ['case', ['get', 'closed'], '#616161', '#1565C0'],
        'circle-stroke-width': 2.5,
        'circle-stroke-color': ['case', ['get', 'closed'], '#FF5252', '#FFFFFF'],
      },
    })

    instance.addLayer({
      id: 'stations-label',
      type: 'symbol',
      source: STATIONS_SOURCE_ID,
      layout: {
        'text-field': ['get', 'badge'],
        'text-size': 11,
        'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
        'text-allow-overlap': true,
      },
      paint: {
        'text-color': '#FFFFFF',
      },
    })

    // Docked bikes: only shown when zoomed in (>= 14) so they don't cover station counts
    instance.addLayer({
      id: 'bikes-docked-circle',
      type: 'circle',
      source: BIKES_SOURCE_ID,
      minzoom: 14,
      filter: ['get', 'docked'],
      paint: bikeCirclePaint,
    })

    instance.addLayer({
      id: 'bikes-docked-alert',
      type: 'symbol',
      source: BIKES_SOURCE_ID,
      minzoom: 14,
      filter: ['get', 'docked'],
      layout: bikeAlertLayout,
      paint: { 'text-color': '#FFFFFF' },
    })
  }

  function syncDockedLayerZoom(): void {
    const instance = map.value
    if (!instance || !mapReady.value) return
    const minZoom = filterActive?.value ? 0 : 14
    if (instance.getLayer('bikes-docked-circle')) {
      instance.setLayerZoomRange('bikes-docked-circle', minZoom, 24)
    }
    if (instance.getLayer('bikes-docked-alert')) {
      instance.setLayerZoomRange('bikes-docked-alert', minZoom, 24)
    }
  }

  function flyToBike(bike: Bike): void {
    const instance = map.value
    if (!instance) return
    instance.flyTo({
      center: bike.coordinates,
      zoom: Math.max(instance.getZoom(), 15),
      essential: true,
    })
    const stationLabel = bike.station_id
      ? stations.value.find((s) => s.id === bike.station_id)?.label
      : undefined
    openEntityPopup(instance, bike.coordinates, { type: 'bike', bike, stationLabel }, 14)
  }

  onMounted(() => {
    const container = containerRef.value
    if (!container) return

    const token = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN as string | undefined
    if (!token || token.trim() === '' || token === 'your_mapbox_access_token_here') {
      mapError.value =
        'Missing Mapbox access token. Set VITE_MAPBOX_ACCESS_TOKEN in your .env file.'
      return
    }

    mapboxgl.accessToken = token

    const instance = new mapboxgl.Map({
      container,
      style: MAP_STYLE,
      center: PARIS_CENTER,
      zoom: INITIAL_ZOOM,
    })

    instance.addControl(new mapboxgl.NavigationControl(), 'top-right')

    instance.on('load', () => {
      addFleetLayers(instance)
      bindEntityInteractions(instance)
      mapReady.value = true
      syncDockedLayerZoom()
      syncSources()
    })

    instance.on('error', (event) => {
      if (!mapError.value && event.error?.message) {
        mapError.value = event.error.message
      }
    })

    map.value = instance
  })

  watch([stations, bikes], () => {
    syncSources()

    // Keep open popup in sync with store updates, or close it if bike left the filtered set
    if (selectedEntity.value?.type === 'bike') {
      const currentId = selectedEntity.value.bike.id
      const updated = bikes.value.find((b) => b.id === currentId)
      if (!updated) {
        closePopup()
      } else {
        const stationLabel = updated.station_id
          ? stations.value.find((s) => s.id === updated.station_id)?.label
          : undefined
        selectedEntity.value = { type: 'bike', bike: updated, stationLabel }
      }
    } else if (selectedEntity.value?.type === 'station') {
      const currentId = selectedEntity.value.station.id
      const updated = stations.value.find((s) => s.id === currentId)
      if (!updated) {
        closePopup()
      } else {
        selectedEntity.value = { type: 'station', station: updated }
      }
    }
  })

  if (filterActive) {
    watch(filterActive, () => {
      syncDockedLayerZoom()
    })
  }

  if (serviceArea) {
    watch(serviceArea, () => {
      syncSources()
    })
  }

  function bindEntityInteractions(instance: MapboxMap): void {
    const bikeLayers = new Set(['bikes-docked-circle', 'bikes-free-circle'])
    const interactiveLayers = ['bikes-docked-circle', 'stations-circle', 'bikes-free-circle']

    for (const layerId of interactiveLayers) {
      instance.on('mouseenter', layerId, () => {
        if (!placementMode.value) {
          instance.getCanvas().style.cursor = 'pointer'
        }
      })
      instance.on('mouseleave', layerId, () => {
        instance.getCanvas().style.cursor = placementMode.value ? 'crosshair' : ''
      })
    }

    instance.on('click', (event) => {
      if (placementMode.value) {
        const coords: Coordinates = [
          Number(event.lngLat.lng.toFixed(6)),
          Number(event.lngLat.lat.toFixed(6)),
        ]
        setDraftMarker(instance, coords)
        return
      }

      const features = instance.queryRenderedFeatures(event.point, {
        layers: interactiveLayers,
      })
      const topFeature = features[0]
      const props = (topFeature as { properties?: Record<string, unknown> | null } | undefined)
        ?.properties
      if (!props?.id) return

      const entityId = String(props.id)
      const layerId = topFeature?.layer?.id

      if (layerId && bikeLayers.has(layerId)) {
        const bike = bikes.value.find((b) => b.id === entityId)
        if (!bike) return
        const stationLabel = bike.station_id
          ? stations.value.find((s) => s.id === bike.station_id)?.label
          : undefined

        openEntityPopup(instance, bike.coordinates, { type: 'bike', bike, stationLabel }, 14)
      } else if (layerId === 'stations-circle') {
        const station = stations.value.find((s) => s.id === entityId)
        if (!station) return

        openEntityPopup(instance, station.coordinates, { type: 'station', station }, 16)
      }
    })
  }

  onUnmounted(() => {
    closePopup()
    clearDraftMarker()
    map.value?.remove()
    map.value = null
    mapReady.value = false
  })

  return {
    map,
    mapReady,
    mapError,
    selectedEntity,
    popupContainer,
    placementMode,
    draftStationCoords,
    startStationPlacement,
    cancelStationPlacement,
    flyToBike,
    closePopup,
  }
}
