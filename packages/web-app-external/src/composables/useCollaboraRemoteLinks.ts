import { markRaw, type Ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { stringify } from 'qs'
import { Resource, urlJoin } from '@opencloud-eu/web-client'
import {
  FilePickerModal,
  useCapabilityStore,
  useConfigStore,
  useFolderLink,
  useMessages,
  useModals,
  useRequest
} from '@opencloud-eu/web-pkg'

// Collabora remote links, see https://sdk.collaboraonline.com/docs/remote_links.html
// The picked file is registered at Collabora with its resource id as persistent
// link, which the collaboration service resolves again via linkaccess.

export interface GetPermanentLinkValues {
  Nonce: string
  Endpoint: string
  MimeTypeFilter?: string[]
  // only set when the user locates a missing source
  PersistentLink?: string
}

export function useCollaboraRemoteLinks({
  resource,
  appName
}: {
  resource: Ref<Resource>
  appName: Ref<string>
}) {
  const { $gettext } = useGettext()
  const { dispatchModal } = useModals()
  const { showErrorMessage } = useMessages()
  const { getParentFolderLink } = useFolderLink()
  const { makeRequest } = useRequest()
  const configStore = useConfigStore()
  const capabilityStore = useCapabilityStore()

  function handleUiGetPermanentLink(values: GetPermanentLinkValues, origin: string): void {
    const { Nonce, Endpoint, PersistentLink } = values

    // the endpoint receives an access token, only send it to the Collabora server that asked
    if (typeof Nonce !== 'string' || new URL(Endpoint).origin !== origin) {
      console.error('UI_GetPermanentLink: missing Nonce or Endpoint not on the Collabora origin')
      return
    }

    dispatchModal({
      elementClass: 'file-picker-modal',
      title: PersistentLink
        ? $gettext('Locate the missing presentation')
        : $gettext('Add presentation'),
      customComponent: markRaw(FilePickerModal),
      hideActions: true,
      customComponentAttrs: () => ({
        parentFolderLink: getParentFolderLink(unref(resource)),
        allowedFileTypes: values.MimeTypeFilter ?? [],
        callbackFn: ({ resource: picked }: { resource: Resource }) =>
          registerPickedFile({ picked, Nonce, Endpoint, PersistentLink })
      }),
      focusTrapInitial: false
    })
  }

  async function registerPickedFile({
    picked,
    Nonce,
    Endpoint,
    PersistentLink
  }: {
    picked: Resource
    Nonce: string
    Endpoint: string
    PersistentLink?: string
  }): Promise<void> {
    try {
      if (picked.fileId === unref(resource).fileId) {
        throw new Error($gettext('A presentation cannot link to itself.'))
      }

      const { wopiSrc, accessToken } = await openReadOnly(picked)

      // the nonce authorizes the request, so no credentials and no other headers
      const response = await fetch(Endpoint, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Nonce,
          Links: [
            {
              WOPISrc: wopiSrc,
              AccessToken: accessToken,
              BaseFileName: picked.name,
              ...(picked.mdate && { LastModifiedTime: toWopiTime(picked.mdate) }),
              // files shared with the user have a share jail id, the persistent
              // link needs the real id that resolves for every user
              PersistentLink: PersistentLink ?? picked.remoteItemId ?? picked.fileId
            }
          ]
        })
      })
      if (!response.ok) {
        throw new Error(
          $gettext('Collabora answered with status %{status}.', { status: String(response.status) })
        )
      }
    } catch (e) {
      console.error(e)
      showErrorMessage({
        title: $gettext('Unable to add »%{name}«', { name: picked.name }),
        errors: [e]
      })
    }
  }

  // get a WOPISrc and a read only token for the picked file, like opening it would
  async function openReadOnly(picked: Resource): Promise<{ wopiSrc: string; accessToken: string }> {
    const openUrl = urlJoin(configStore.serverUrl, capabilityStore.filesAppProviders[0].open_url)
    const query = stringify({
      file_id: picked.fileId,
      app_name: unref(appName),
      view_mode: 'read'
    })
    const { data } = await makeRequest('POST', `${openUrl}?${query}`)

    const wopiSrc = new URL(data.app_url).searchParams.get('WOPISrc')
    const accessToken = data.form_parameters?.access_token
    if (!wopiSrc || !accessToken) {
      throw new Error('app/open returned no WOPISrc or access token')
    }
    return { wopiSrc, accessToken }
  }

  return { handleUiGetPermanentLink }
}

// mdate has whole seconds, e.g. "Mon, 30 Nov 2026 10:00:00 GMT". Collabora compares it
// as text with the LastModifiedTime from linkaccess, so use the same WOPI format:
// 2026-11-30T10:00:00.0000000Z
function toWopiTime(mdate: string): string {
  return new Date(mdate).toISOString().replace('.000Z', '.0000000Z')
}
