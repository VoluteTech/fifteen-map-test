export type Coordinates = [number, number] // [longitude, latitude]

export const SERVICE_STATUS = {
  FREE: 1,
  BOOKED: 2,
  IN_USE: 3,
} as const

export type ServiceStatus = (typeof SERVICE_STATUS)[keyof typeof SERVICE_STATUS]

export const SERVICE_STATUS_LABELS: Record<ServiceStatus, string> = {
  [SERVICE_STATUS.FREE]: 'Free',
  [SERVICE_STATUS.BOOKED]: 'Booked',
  [SERVICE_STATUS.IN_USE]: 'In use',
}

export interface Bike {
  id: string
  serial_number: string
  coordinates: Coordinates
  in_order: boolean
  service_status: ServiceStatus
  battery_level: number
  station_id: string | undefined
}

export interface Station {
  id: string
  label: string
  coordinates: Coordinates
  fill: number
  capacity: number
  closed: boolean
}

export type BikeUpdatableFields = Pick<Bike, 'in_order' | 'battery_level' | 'service_status'>
export type BikeUpdatePayload = Partial<BikeUpdatableFields>

export interface StationCreatePayload {
  label: string
  coordinates: Coordinates
  capacity: number
  closed: boolean
}

export type StationUpdatePayload = Partial<Pick<Station, 'closed' | 'coordinates'>>

export type EntityType = 'bike' | 'station'

export type PopupEntity =
  | { type: 'bike'; bike: Bike; stationLabel?: string }
  | { type: 'station'; station: Station }
