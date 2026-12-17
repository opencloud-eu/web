import { unref } from 'vue'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useModals } from '@opencloud-eu/web-pkg'
import { useSpaceActionsCreate } from '../../../../../src/composables/actions'

vi.mock('../../../../../src/components/Modals/CreateSpaceModal.vue', () => ({
  default: {}
}))

describe('useSpaceActionsCreateSpace', () => {
  describe('method "isVisible"', () => {
    it.each([true, false])('is enabled based on the capability', (canCreate) => {
      getWrapper({
        abilities: canCreate ? [{ action: 'create-all', subject: 'Drive' }] : [],
        setup: ({ actions }) => {
          expect(unref(actions)[0].isVisible()).toEqual(canCreate)
        }
      })
    })
  })
  describe('method "handler"', () => {
    it('creates a modal', async () => {
      let actions: ReturnType<typeof useSpaceActionsCreate>['actions']
      let dispatchModal: ReturnType<typeof useModals>['dispatchModal']
      const { mocks } = getWrapper({
        setup: (instance) => {
          actions = instance.actions
          dispatchModal = useModals().dispatchModal
        }
      })
      await unref(actions)[0].handler()
      expect(mocks.$loadingService.addTask).toHaveBeenCalled()
      expect(dispatchModal).toHaveBeenCalled()
    })
  })
})

function getWrapper({
  setup,
  abilities = []
}: {
  setup: (instance: ReturnType<typeof useSpaceActionsCreate>) => void
  abilities?: any[]
}) {
  const mocks = defaultComponentMocks()
  vi.spyOn(mocks.$loadingService, 'addTask')
  return {
    mocks,
    wrapper: getComposableWrapper(
      () => {
        const instance = useSpaceActionsCreate()
        setup(instance)
      },
      { mocks, provide: mocks, pluginOptions: { abilities } }
    )
  }
}
