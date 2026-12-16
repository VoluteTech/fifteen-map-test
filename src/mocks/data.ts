import { SERVICE_STATUS, type Bike, type Coordinates, type ServiceStatus, type Station } from '@/types'

interface StationSeed {
  label: string
  coordinates: Coordinates
  capacity: number
  closed?: boolean
}

// Deterministic PRNG (Mulberry32) so mock data is reproducible across reloads and tests
function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const STATION_SEEDS: StationSeed[] = [
  // Central Paris
  { label: 'Châtelet – Les Halles', coordinates: [2.347, 48.8584], capacity: 28 },
  { label: 'Place de la République', coordinates: [2.3638, 48.8675], capacity: 26 },
  { label: 'Place de la Bastille', coordinates: [2.3692, 48.8532], capacity: 24 },
  { label: 'Gare du Nord', coordinates: [2.3553, 48.8809], capacity: 30 },
  { label: 'Gare de Lyon', coordinates: [2.3735, 48.8443], capacity: 28 },
  { label: 'Gare Montparnasse', coordinates: [2.3219, 48.8414], capacity: 26 },
  { label: 'Place de la Nation', coordinates: [2.3959, 48.8484], capacity: 22 },
  { label: 'Opéra Garnier', coordinates: [2.3316, 48.8719], capacity: 20 },
  { label: 'Trocadéro', coordinates: [2.2873, 48.8628], capacity: 20 },
  { label: 'Champ-de-Mars', coordinates: [2.2986, 48.8556], capacity: 22 },
  { label: 'Pigalle', coordinates: [2.3374, 48.8822], capacity: 16 },
  { label: 'Belleville', coordinates: [2.3769, 48.872], capacity: 18 },
  { label: 'Place d’Italie', coordinates: [2.3555, 48.8316], capacity: 20 },
  { label: 'Denfert-Rochereau', coordinates: [2.3324, 48.8339], capacity: 18, closed: true },
  { label: 'Porte de Versailles', coordinates: [2.2877, 48.8323], capacity: 20 },
  { label: 'Batignolles', coordinates: [2.3177, 48.8878], capacity: 16 },

  // Greater Paris (Petite Couronne)
  { label: 'La Défense – Grande Arche', coordinates: [2.2378, 48.8924], capacity: 30 },
  { label: 'Saint-Denis – Basilique', coordinates: [2.3596, 48.9362], capacity: 20 },
  { label: 'Saint-Ouen – Mairie', coordinates: [2.3335, 48.9119], capacity: 18 },
  { label: 'Clichy – Mairie', coordinates: [2.3056, 48.9044], capacity: 16 },
  { label: 'Levallois-Perret – Anatole France', coordinates: [2.2856, 48.8919], capacity: 18 },
  { label: 'Neuilly-sur-Seine – Sablons', coordinates: [2.2724, 48.8809], capacity: 16 },
  { label: 'Boulogne-Billancourt – Marcel Sembat', coordinates: [2.2435, 48.8338], capacity: 22 },
  { label: 'Issy-les-Moulineaux – Mairie', coordinates: [2.2734, 48.8244], capacity: 18 },
  { label: 'Vanves – Plateau', coordinates: [2.2889, 48.8206], capacity: 14 },
  { label: 'Montrouge – Mairie', coordinates: [2.3198, 48.8186], capacity: 18 },
  { label: 'Gentilly – RER', coordinates: [2.341, 48.8152], capacity: 14, closed: true },
  { label: 'Villejuif – Louis Aragon', coordinates: [2.3672, 48.7869], capacity: 16 },
  { label: 'Ivry-sur-Seine – Mairie', coordinates: [2.3845, 48.8112], capacity: 18 },
  { label: 'Créteil – Préfecture', coordinates: [2.4596, 48.7798], capacity: 20 },
  { label: 'Vincennes – Château', coordinates: [2.4359, 48.8445], capacity: 22 },
  { label: 'Montreuil – Croix de Chavaux', coordinates: [2.4359, 48.8576], capacity: 20 },
  { label: 'Bagnolet – Gallieni', coordinates: [2.4163, 48.8648], capacity: 16 },
  { label: 'Pantin – Église', coordinates: [2.4129, 48.8936], capacity: 18 },
  { label: 'Aubervilliers – Mairie', coordinates: [2.3822, 48.9132], capacity: 16, closed: true },
  { label: 'Asnières-sur-Seine – Gare', coordinates: [2.2833, 48.9058], capacity: 16 },
  { label: 'Nanterre – Préfecture', coordinates: [2.2232, 48.8958], capacity: 18 },
  { label: 'Suresnes – Mont Valérien', coordinates: [2.2206, 48.8718], capacity: 14 },
]

// Bounding box covering Paris & Greater Paris (Petite Couronne)
const GREATER_PARIS_BOUNDS = {
  minLng: 2.21,
  maxLng: 2.47,
  minLat: 48.78,
  maxLat: 48.94,
} as const

export interface MockFleetData {
  stations: Station[]
  bikes: Bike[]
}

export function generateMockFleetData(seed = 202501): MockFleetData {
  const rand = createRng(seed)
  const stations: Station[] = []
  const bikes: Bike[] = []

  let bikeCounter = 1

  const nextSerial = (): string => {
    const num = String(bikeCounter).padStart(4, '0')
    return `PAR-${num}`
  }

  const pickStatus = (docked: boolean): ServiceStatus => {
    const r = rand()
    if (docked) {
      return r < 0.8 ? SERVICE_STATUS.FREE : SERVICE_STATUS.BOOKED
    }
    if (r < 0.5) return SERVICE_STATUS.FREE
    if (r < 0.72) return SERVICE_STATUS.BOOKED
    return SERVICE_STATUS.IN_USE
  }

  // Create stations and docked bikes
  STATION_SEEDS.forEach((seedStation, index) => {
    const stationId = `station-${String(index + 1).padStart(3, '0')}`
    const closed = Boolean(seedStation.closed)

    // Dock between 0 and ~4 bikes per open station so total bikes stay readable on the map
    const dockedCount = closed ? 0 : Math.floor(rand() * 4) + 1
    const fill = Math.min(seedStation.capacity, dockedCount)

    stations.push({
      id: stationId,
      label: seedStation.label,
      coordinates: [...seedStation.coordinates],
      fill,
      capacity: seedStation.capacity,
      closed,
    })

    for (let i = 0; i < fill; i++) {
      // Slight jitter around station coordinates (~15-30m) so docked bikes are distinguishable
      const jitterLng = (rand() - 0.5) * 0.0004
      const jitterLat = (rand() - 0.5) * 0.0003
      const batteryLevel = Math.floor(rand() * 96) + 5 // 5..100
      const inOrder = batteryLevel > 10 && rand() > 0.12

      bikes.push({
        id: `bike-${String(bikeCounter).padStart(4, '0')}`,
        serial_number: nextSerial(),
        coordinates: [
          Number((seedStation.coordinates[0] + jitterLng).toFixed(6)),
          Number((seedStation.coordinates[1] + jitterLat).toFixed(6)),
        ],
        in_order: inOrder,
        service_status: pickStatus(true),
        battery_level: batteryLevel,
        station_id: stationId,
      })
      bikeCounter++
    }
  })

  // Create free-floating bikes scattered across Paris & Greater Paris
  const freeFloatingCount = 65
  for (let i = 0; i < freeFloatingCount; i++) {
    const lng =
      GREATER_PARIS_BOUNDS.minLng +
      rand() * (GREATER_PARIS_BOUNDS.maxLng - GREATER_PARIS_BOUNDS.minLng)
    const lat =
      GREATER_PARIS_BOUNDS.minLat +
      rand() * (GREATER_PARIS_BOUNDS.maxLat - GREATER_PARIS_BOUNDS.minLat)
    const batteryLevel = Math.floor(rand() * 101) // 0..100
    const inOrder = batteryLevel > 8 && rand() > 0.18

    bikes.push({
      id: `bike-${String(bikeCounter).padStart(4, '0')}`,
      serial_number: nextSerial(),
      coordinates: [Number(lng.toFixed(6)), Number(lat.toFixed(6))],
      in_order: inOrder,
      service_status: pickStatus(false),
      battery_level: batteryLevel,
      station_id: undefined,
    })
    bikeCounter++
  }

  return { stations, bikes }
}
