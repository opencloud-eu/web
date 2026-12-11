import App from '../../src/App.vue'
import { HandleUpload } from '../../src/HandleUpload'
import {
  defaultComponentMocks,
  defaultPlugins,
  RouteLocation,
  shallowMount
} from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'

describe('Files App', () => {
  it('does not add the routed view wrapper to the tab order', () => {
    const { wrapper } = getWrapper()
    const filesWrapper = wrapper.find('.files-wrapper')
    expect(filesWrapper.exists()).toBeTruthy()
    expect(filesWrapper.attributes('tabindex')).toBeUndefined()
  })
  it('sets up the upload handling for all of its views', () => {
    const { mocks } = getWrapper()
    expect(mocks.$uppyService.addPlugin).toHaveBeenCalledWith(
      HandleUpload,
      expect.objectContaining({ id: 'FilesAppHandleUpload' })
    )
  })
})

function getWrapper() {
  const mocks = defaultComponentMocks({
    currentRoute: mock<RouteLocation>({ path: '/files/spaces/personal' })
  })
  mocks.$uppyService.getPlugin.mockReturnValue(undefined)

  return {
    mocks,
    wrapper: shallowMount(App, {
      global: {
        plugins: [...defaultPlugins()],
        mocks,
        provide: mocks
      }
    })
  }
}
