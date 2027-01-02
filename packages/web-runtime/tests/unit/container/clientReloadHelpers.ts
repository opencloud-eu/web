import { mock } from 'vitest-mock-extended'
import { Language } from 'vue3-gettext'
import { RawConfig, UppyService, useConfigStore, useMessages } from '@opencloud-eu/web-pkg'
import { createClientReload } from '../../../src/container/clientReload'

// shared by the tests of clientReload, split into several files by topic

export const baseConfig = (): RawConfig => ({
  server: 'https://opencloud.test',
  theme: 'https://opencloud.test/themes/opencloud/theme.json',
  options: {},
  apps: ['files', 'preview'],
  scripts: [],
  styles: []
})

export const language = mock<Language>({
  $gettext: (msgid: string) => msgid,
  $ngettext: (msgid: string, plural: string, n: number, params: Record<string, string>) =>
    (n === 1 ? msgid : plural).replace('%{seconds}', params.seconds)
})

export const configResponse = (
  config: unknown,
  {
    status = 200,
    etag = 'W/"1"',
    fingerprint
  }: { status?: number; etag?: string; fingerprint?: string } = {}
) =>
  mock<Response>({
    status,
    headers: new Headers({ ETag: etag, ...(fingerprint && { 'X-Web-Fingerprint': fingerprint }) }),
    json: () => Promise.resolve(config)
  })

export const mockFetch = (
  config: unknown,
  options?: { status?: number; etag?: string; fingerprint?: string }
) => {
  return vi.spyOn(global, 'fetch').mockResolvedValue(configResponse(config, options))
}

export const getWrapper = ({
  isUploadInProgress = false,
  loadedFingerprint,
  loadedEtag
}: { isUploadInProgress?: boolean; loadedFingerprint?: string; loadedEtag?: string } = {}) => {
  const configStore = useConfigStore()
  configStore.loadConfig(baseConfig())
  const messageStore = useMessages()
  const themeStore = mock<any>({ currentTheme: { name: 'OpenCloud' } })
  const uppyService = mock<UppyService>()
  uppyService.isUploadInProgress.mockReturnValue(isUploadInProgress)
  const clientReload = createClientReload({
    configurationPath: '/config.json',
    configStore,
    messageStore,
    themeStore,
    uppyService,
    loadedFingerprint,
    loadedEtag,
    language
  })
  return { clientReload, configStore, messageStore, themeStore, uppyService }
}
