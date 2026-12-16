import { useModals, useCapabilityStore } from '@opencloud-eu/web-pkg'
import { computed, markRaw } from 'vue'
import { useGettext } from 'vue3-gettext'
import { UserAction } from '@opencloud-eu/web-pkg'

export function useUserActionsCreateUser() {
  const { dispatchModal } = useModals()
  const capabilityStore = useCapabilityStore()
  const { $gettext } = useGettext()

  const actions = computed((): UserAction[] => [
    {
      name: 'create-user',
      icon: 'add',
      class: 'oc-users-actions-create-user',
      label: () => $gettext('New user'),
      isVisible: () => !capabilityStore.graphUsersCreateDisabled,
      handler: async () => {
        // lazy, so the admin settings entry doesn't carry the modal
        const { default: CreateUserModal } =
          await import('../../../components/Users/CreateUserModal.vue')
        dispatchModal({
          title: $gettext('Create user'),
          customComponent: markRaw(CreateUserModal),
          focusTrapInitial: '#create-user-input-user-name'
        })
      }
    }
  ])

  return {
    actions
  }
}
