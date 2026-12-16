import { describe, it, expect, vi } from 'vitest'
import { createPinia } from 'pinia'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'

import { mount } from '@vue/test-utils'
import App from '../App.vue'

vi.mock('mapbox-gl', () => ({
  default: {
    accessToken: '',
    Map: class {
      addControl = vi.fn()
      on = vi.fn()
      remove = vi.fn()
    },
    NavigationControl: class {},
    Popup: class {},
  },
}))

describe('App', () => {
  it('mounts and renders the fleet map legend', () => {
    const vuetify = createVuetify({ components, directives })
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia(), vuetify],
      },
    })
    expect(wrapper.text()).toContain('Station')
    expect(wrapper.text()).toContain('Bike')
  })
})
