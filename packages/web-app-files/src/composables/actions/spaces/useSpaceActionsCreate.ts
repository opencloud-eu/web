import { computed, markRaw } from 'vue'
import { useGettext } from 'vue3-gettext'
import { SpaceAction, useAbility, useLoadingService, useModals } from '@opencloud-eu/web-pkg'

export const useSpaceActionsCreate = () => {
  const { dispatchModal } = useModals()
  const { $gettext } = useGettext()
  const { can } = useAbility()
  const loadingService = useLoadingService()

  const actions = computed((): SpaceAction[] => [
    {
      name: 'create',
      icon: 'add',
      class: 'oc-files-actions-create-space-trigger',
      label: () => $gettext('New Space'),
      isVisible: () => can('create-all', 'Drive'),
      handler: async () => {
        // lazy, the modal pulls in the editor chunk
        const { default: CreateSpaceModal } = await loadingService.addTask(
          () => import('../../../components/Modals/CreateSpaceModal.vue'),
          { warnBeforeUnload: false }
        )
        dispatchModal({
          title: $gettext('Create a new space'),
          focusTrapInitial: '#create-space-input',
          customComponent: markRaw(CreateSpaceModal),
          hideConfirmButton: true
        })
      }
    }
  ])

  return {
    actions
  }
}
