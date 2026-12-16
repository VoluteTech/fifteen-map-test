import { describe, expect, it } from 'vitest'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { mount } from '@vue/test-utils'
import EntityPopup from '@/components/EntityPopup.vue'
import { SERVICE_STATUS, type Bike, type PopupEntity, type Station } from '@/types'

function mountPopup(entity: PopupEntity) {
  const vuetify = createVuetify({ components, directives })
  return mount(EntityPopup, {
    props: { entity },
    global: {
      plugins: [vuetify],
    },
  })
}

describe('EntityPopup', () => {
  it('renders a docked bike with battery progress bar and station label', () => {
    const bike: Bike = {
      id: 'bike-0001',
      serial_number: 'PAR-0001',
      coordinates: [2.347, 48.8584],
      in_order: true,
      service_status: SERVICE_STATUS.FREE,
      battery_level: 85,
      station_id: 'station-001',
    }

    const wrapper = mountPopup({
      type: 'bike',
      bike,
      stationLabel: 'Châtelet – Les Halles',
    })

    expect(wrapper.text()).toContain('Bike PAR-0001')
    expect(wrapper.text()).toContain('In order')
    expect(wrapper.text()).toContain('Free')
    expect(wrapper.text()).toContain('85%')
    expect(wrapper.text()).not.toContain('(Low)')
    expect(wrapper.text()).toContain('Station: Châtelet – Les Halles')

    const progress = wrapper.find('[role="progressbar"]')
    expect(progress.exists()).toBe(true)
    expect(progress.attributes('aria-valuenow')).toBe('85')
  })

  it('renders a free-floating out-of-order low-battery bike', () => {
    const bike: Bike = {
      id: 'bike-0002',
      serial_number: 'PAR-0002',
      coordinates: [2.3522, 48.8566],
      in_order: false,
      service_status: SERVICE_STATUS.IN_USE,
      battery_level: 12,
      station_id: undefined,
    }

    const wrapper = mountPopup({ type: 'bike', bike })

    expect(wrapper.text()).toContain('Out of order')
    expect(wrapper.text()).toContain('In use')
    expect(wrapper.text()).toContain('12% (Low)')
    expect(wrapper.text()).toContain('Free-floating')
  })

  it('renders open and closed stations', () => {
    const station: Station = {
      id: 'station-001',
      label: 'Gare du Nord',
      coordinates: [2.3553, 48.8809],
      fill: 4,
      capacity: 30,
      closed: false,
    }

    const openWrapper = mountPopup({ type: 'station', station })
    expect(openWrapper.text()).toContain('Gare du Nord')
    expect(openWrapper.text()).toContain('Open')
    expect(openWrapper.text()).toContain('4 / 30 bikes')

    const closedWrapper = mountPopup({
      type: 'station',
      station: { ...station, fill: 0, closed: true },
    })
    expect(closedWrapper.text()).toContain('Closed')
    expect(closedWrapper.text()).toContain('0 / 30 bikes')
  })
})
