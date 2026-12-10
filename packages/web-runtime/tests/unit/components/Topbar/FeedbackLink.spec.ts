import FeedbackLink from '../../../../src/components/Topbar/FeedbackLink.vue'
import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'

describe('FeedbackLink component', () => {
  describe('properties', () => {
    it('allows to overwrite the link href', async () => {
      const { wrapper } = getWrapper()
      const url = 'https://some-link.tld/'
      await wrapper.setProps({ href: url })
      expect(wrapper.find('a').attributes().href).toEqual(url)
    })
    it('allows to overwrite the link ariaLabel', async () => {
      const { wrapper } = getWrapper()
      const ariaLabel = 'some aria label'
      await wrapper.setProps({ ariaLabel })
      expect(wrapper.find('a').attributes()['aria-label']).toEqual(ariaLabel)
    })
    it('allows to overwrite the link description', async () => {
      const { wrapper } = getWrapper()
      const description = 'some lengthy description'
      await wrapper.setProps({ description })
      expect(wrapper.find('#oc-feedback-link-description').text()).toEqual(description)
    })
    it('hides the description from screen readers apart from the link description', () => {
      const { wrapper } = getWrapper()
      expect(wrapper.find('a').attributes('aria-describedby')).toBe('oc-feedback-link-description')
      expect(wrapper.find('#oc-feedback-link-description').attributes('aria-hidden')).toBe('true')
    })
  })
})

const getWrapper = () => {
  return {
    wrapper: mount(FeedbackLink, {
      global: {
        plugins: [...defaultPlugins()]
      }
    })
  }
}
