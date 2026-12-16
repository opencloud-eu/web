import { useModals, UserAction } from '@opencloud-eu/web-pkg'
import { computed, markRaw } from 'vue'
import { useGettext } from 'vue3-gettext'

export function useGroupActionsCreateGroup() {
  const { dispatchModal } = useModals()
  const { $gettext } = useGettext()

  const actions = computed((): UserAction[] => [
    {
      name: 'create-group',
      icon: 'add',
      class: 'oc-groups-actions-create-group',
      label: () => $gettext('New group'),
      isVisible: () => true,
      handler: async () => {
        // lazy, so the admin settings entry doesn't carry the modal
        const { default: CreateGroupModal } =
          await import('../../../components/Groups/CreateGroupModal.vue')
        dispatchModal({
          title: $gettext('Create group'),
          customComponent: markRaw(CreateGroupModal),
          focusTrapInitial: '#create-group-input-display-name'
        })
      }
    }
  ])

  return {
    actions
  }
}
