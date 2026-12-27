import { computed, markRaw } from 'vue'
import { useGettext } from 'vue3-gettext'
import { HttpError, isProjectSpaceResource, SpaceResource } from '@opencloud-eu/web-client'
import {
  EmojiPickerModal,
  SpaceAction,
  SpaceActionOptions,
  emojiToImage,
  useCreateSpace,
  useLoadingService,
  useMessages,
  useModals,
  useUserStore
} from '@opencloud-eu/web-pkg'

export const useSpaceActionsSetIcon = () => {
  const userStore = useUserStore()
  const { showMessage, showErrorMessage } = useMessages()
  const { $gettext } = useGettext()
  const loadingService = useLoadingService()
  const { setSpaceImage } = useCreateSpace()
  const { dispatchModal } = useModals()

  const handler = ({ resources }: SpaceActionOptions) => {
    if (resources.length !== 1) {
      return
    }

    dispatchModal({
      elementClass: 'w-auto',
      title: $gettext('Set icon for »%{space}«', { space: resources[0].name }),
      hideActions: true,
      customComponent: markRaw(EmojiPickerModal),
      focusTrapInitial: false,
      onConfirm: (emoji: string) => setIconSpace(resources[0], emoji)
    })
  }

  const setIconSpace = (space: SpaceResource, emoji: string) => {
    return loadingService.addTask(async () => {
      try {
        const content = (await emojiToImage(emoji)) as ArrayBuffer
        await setSpaceImage(space, content)
        showMessage({ title: $gettext('Space icon was set successfully') })
      } catch (error) {
        console.error(error)

        if (error instanceof HttpError && error.statusCode === 507) {
          showErrorMessage({
            title: $gettext('Failed to set space icon'),
            desc: $gettext('Not enough quota to set the space icon'),
            errors: [error]
          })
          return
        }

        showErrorMessage({
          title: $gettext('Failed to set space icon'),
          errors: [error]
        })
      }
    })
  }

  const actions = computed((): SpaceAction[] => [
    {
      name: 'set-space-icon',
      icon: 'emoji-sticker',
      handler,
      label: () => {
        return $gettext('Set icon')
      },
      isVisible: ({ resources }) => {
        if (resources.length !== 1) {
          return false
        }

        if (!isProjectSpaceResource(resources[0])) {
          return false
        }

        return resources[0].canEditImage({ user: userStore.user })
      },
      class: 'oc-files-actions-set-space-icon-trigger'
    }
  ])

  return {
    actions,
    setIconSpace
  }
}
