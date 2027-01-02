import { isTrashResource } from '@opencloud-eu/web-client'
import { FileAction, FileActionOptions, useDownloadFile } from '@opencloud-eu/web-pkg'
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'

export const useFileActionsDownloadFile = () => {
  const { $gettext } = useGettext()
  const { downloadFile } = useDownloadFile()
  const handler = ({ space, resources }: FileActionOptions) => {
    downloadFile(space, resources[0])
  }

  const actions = computed((): FileAction[] => [
    {
      name: 'download-file',
      icon: 'file-download',
      handler,
      label: () => {
        return $gettext('Download')
      },
      isVisible: ({ resources }) => {
        if (resources.length !== 1) {
          return false
        }
        if (resources[0].isFolder) {
          return false
        }
        if (isTrashResource(resources[0])) {
          return false
        }
        // the server holds the content back until the processing finished
        if (resources[0].processing === true) {
          return false
        }
        return resources[0].canDownload()
      },
      class: 'oc-files-actions-download-file-trigger'
    }
  ])

  return {
    actions
  }
}
