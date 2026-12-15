import DefaultProgressBar from '../../../src/components/DefaultProgressBar.vue'
import { defaultPlugins, shallowMount } from '@opencloud-eu/web-test-helpers'
import { OcProgress } from '@opencloud-eu/design-system/components'
import { ProgressBarProps } from '../../../src'

const selectors = {
  defaultProgressBar: '#oc-default-progress-bar',
  progressStub: 'oc-progress-stub'
}

describe('DefaultProgressBar', () => {
  it('should not render when not active', () => {
    const { wrapper } = getWrapper({ active: false, progress: null })
    expect(wrapper.find(selectors.defaultProgressBar).exists()).toBeFalsy()
  })
  it('should render when active', () => {
    const { wrapper } = getWrapper({ active: true, progress: null })
    expect(wrapper.find(selectors.defaultProgressBar).exists()).toBeTruthy()
  })
  describe('indeterminate', () => {
    it('progress bar should be in indeterminate when no progress given', () => {
      const { wrapper } = getWrapper({ active: true, progress: null })
      expect(
        wrapper.findComponent<typeof OcProgress>(selectors.progressStub).props('indeterminate')
      ).toBeTruthy()
    })
    it('progress bar should not be in indeterminate when progress given', () => {
      const { wrapper } = getWrapper({ active: true, progress: 50 })
      const progress = wrapper.findComponent<typeof OcProgress>(selectors.progressStub)

      expect(progress.props('indeterminate')).toBeFalsy()
      expect(progress.props('value')).toBe(50)
    })
  })
  it('moves evenly from value to value when it is told how often they come', () => {
    const { wrapper } = getWrapper({ active: true, progress: 40, updateInterval: 100 })
    const progress = wrapper.findComponent<typeof OcProgress>(selectors.progressStub)

    expect(progress.props('transitionDuration')).toBe(100)
    expect(progress.props('transitionTimingFunction')).toBe('linear')
  })
  it('leaves the pace to the progress bar when it is not told how often they come', () => {
    const { wrapper } = getWrapper({ active: true, progress: 40 })
    const progress = wrapper.findComponent<typeof OcProgress>(selectors.progressStub)

    expect(progress.props('transitionDuration')).toBeUndefined()
    expect(progress.props('transitionTimingFunction')).toBeUndefined()
  })
})

function getWrapper(props: ProgressBarProps) {
  return {
    wrapper: shallowMount(DefaultProgressBar, {
      props,
      global: {
        plugins: [...defaultPlugins()]
      }
    })
  }
}
