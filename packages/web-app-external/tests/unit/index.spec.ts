import { mock } from 'vitest-mock-extended'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { AppProviderService, ClassicApplicationScript, MimeType } from '@opencloud-eu/web-pkg'
import externalApp from '../../src/index'

vi.mock('virtual:l10n/web-app-external', () => ({ default: {} }))

describe('external app', () => {
  it('declares the icon url of the app provider as image icon', () => {
    const { extensions } = getAppInfo('https://example.org/collabora.png')
    expect(extensions[0].icon).toEqual({ src: 'https://example.org/collabora.png' })
  })
  it('declares no icon when the app provider has none', () => {
    const { extensions } = getAppInfo('')
    expect(extensions[0].icon).toBeUndefined()
  })
  it.each([
    { appName: 'Collabora', expected: true },
    { appName: 'CollaboraOnline', expected: true },
    { appName: 'OnlyOffice', expected: false }
  ])('opens files that are being processed in $appName: $expected', ({ appName, expected }) => {
    const { extensions } = getAppInfo('', {}, appName)
    expect(extensions[0].canOpenWhileProcessing).toBe(expected)
  })
  it('adds a translated description for known creatable types', () => {
    const { extensions } = getAppInfo('', { allow_creation: true })
    expect(extensions[0].newFileMenu.description()).toBe('Format for print')
  })
  it('adds no description for unknown creatable types', () => {
    const { extensions } = getAppInfo('', {
      allow_creation: true,
      mime_type: 'application/x-unknown',
      description: 'Unknown document'
    })
    expect(extensions[0].newFileMenu.description).toBeUndefined()
  })
  it.each([
    { ext: 'odt', quickCreate: true },
    { ext: 'odp', quickCreate: true },
    { ext: 'ods', quickCreate: false }
  ])('sets quickCreate of creatable $ext files to $quickCreate', ({ ext, quickCreate }) => {
    const { extensions } = getAppInfo('', { allow_creation: true, ext })
    expect(extensions[0].newFileMenu.quickCreate).toBe(quickCreate)
  })
})

function getAppInfo(
  icon: string,
  mimeTypeOverrides: Partial<MimeType> = {},
  appName = 'Collabora'
) {
  const appProviderService = mock<AppProviderService>()
  appProviderService.getMimeTypesByAppName.mockReturnValue([
    {
      ext: 'odt',
      mime_type: 'application/vnd.oasis.opendocument.text',
      app_providers: [{ name: appName, icon, secure_view: false }],
      ...mimeTypeOverrides
    }
  ])

  let script: ClassicApplicationScript
  getComposableWrapper(
    () => {
      script = externalApp.setup({ appName, applicationConfig: {} })
    },
    { provide: { $appProviderService: appProviderService } }
  )
  return script.appInfo
}
