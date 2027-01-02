import OcLoader from './OcLoader.vue'
import { mount } from '@opencloud-eu/web-test-helpers'

describe('OcLoader', () => {
  function getWrapper(props = {}) {
    return mount(OcLoader, {
      props: props
    })
  }
  it('should be exposed as a progressbar with the provided aria-label', () => {
    const wrapper = getWrapper({ ariaLabel: 'test' })
    expect(wrapper.attributes('role')).toBe('progressbar')
    expect(wrapper.attributes('aria-label')).toBe('test')
  })
  describe('when prop flat is enabled', () => {
    it('should set loader flat class to the wrapper', () => {
      const wrapper = getWrapper({ flat: true })
      expect(wrapper.attributes('class')).toContain('oc-loader-flat')
    })
  })
})
