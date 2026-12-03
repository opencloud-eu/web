import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useCapabilityStore } from '../../../../src/composables/piniaStores'
import { createPinia, setActivePinia } from 'pinia'
import { Capabilities } from '@opencloud-eu/web-client/ocs'

describe('useCapabilityStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('has initial capabilities as defaults', () => {
    getWrapper({
      setup: (instance) => {
        expect(Object.keys(instance.capabilities).length).toBeGreaterThan(0)
      }
    })
  })

  describe('method "setCapabilities"', () => {
    it('sets "isInitialized" to true', () => {
      getWrapper({
        setup: (instance) => {
          expect(instance.isInitialized).toBeFalsy()

          const data = { capabilities: {} } as Capabilities
          instance.setCapabilities(data)

          expect(instance.isInitialized).toBeTruthy()
        }
      })
    })
    it('sets given values and overwrites defaults', () => {
      getWrapper({
        setup: (instance) => {
          expect(instance.capabilities.files_sharing.allow_custom).toBeTruthy()

          const data = { capabilities: { files_sharing: { allow_custom: false } } } as Capabilities
          instance.setCapabilities(data)

          expect(instance.capabilities.files_sharing.allow_custom).toBeFalsy()
        }
      })
    })
  })

  describe('computed "tusExtension"', () => {
    it('returns the extensions given by the server', () => {
      getWrapper({
        setup: (instance) => {
          const data = {
            capabilities: { files: { tus_support: { extension: 'creation,creation-with-upload' } } }
          } as Capabilities
          instance.setCapabilities(data)

          expect(instance.tusExtension).toBe('creation,creation-with-upload')
        }
      })
    })
    it('returns an empty string if the server does not support tus', () => {
      getWrapper({
        setup: (instance) => {
          const data = { capabilities: { files: { tus_support: null } } } as Capabilities
          instance.setCapabilities(data)

          expect(instance.tusExtension).toBe('')
        }
      })
    })
  })
})

function getWrapper({
  setup
}: {
  setup: (instance: ReturnType<typeof useCapabilityStore>) => void
}) {
  return {
    wrapper: getComposableWrapper(
      () => {
        const instance = useCapabilityStore()
        setup(instance)
      },
      { pluginOptions: { pinia: false } }
    )
  }
}
