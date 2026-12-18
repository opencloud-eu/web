import { DateTime } from 'luxon'
import ExpirationDateIndicator from '../../../../../src/components/SideBar/Shares/ExpirationDateIndicator.vue'
import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'

describe('ExpirationDateIndicator', () => {
  it('provides the expiration date as screen reader text', () => {
    const { wrapper } = getWrapper()
    expect(wrapper.find('.sr-only').text()).toContain('Share expires')
  })
  it('does not set an aria-label on the icon', () => {
    const { wrapper } = getWrapper()
    expect(wrapper.find('.oc-icon').attributes('aria-label')).toBeUndefined()
  })
})

function getWrapper() {
  return {
    wrapper: mount(ExpirationDateIndicator, {
      props: { expirationDate: DateTime.now().plus({ days: 2 }) },
      global: { plugins: [...defaultPlugins()] }
    })
  }
}
