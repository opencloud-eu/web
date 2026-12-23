import { mock } from 'vitest-mock-extended'
import { HttpError, Resource, SpaceResource } from '@opencloud-eu/web-client'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useAppDataFolder } from '../../../../src/composables/appDefaults'

const personalSpace = mock<SpaceResource>({ driveType: 'personal' })
const projectSpace = mock<SpaceResource>({ driveType: 'project' })
const httpError = (statusCode: number) => new HttpError('', undefined, statusCode)

describe('useAppDataFolder', () => {
  it.each([
    { space: personalSpace, applicationId: 'notes', path: undefined, expected: '/.apps/notes' },
    { space: projectSpace, applicationId: 'notes', path: 'a/b', expected: '/.apps/notes/a/b' },
    { space: projectSpace, applicationId: 'settings/office', expected: '/.apps/settings/office' }
  ])('returns the existing folder $expected', async ({ space, applicationId, path, expected }) => {
    const { getAppDataFolder, getOrCreateAppDataFolder, webdav } = setup({
      applicationId,
      folders: [expected]
    })

    expect((await getAppDataFolder(space, { path })).path).toBe(expected)
    expect((await getOrCreateAppDataFolder(space, { path })).path).toBe(expected)
    expect(webdav.createFolder).not.toHaveBeenCalled()
  })

  it.each([
    { applicationId: 'notes', path: 'a', expected: '/.apps/notes/a' },
    { applicationId: 'settings/office', path: undefined, expected: '/.apps/settings/office' }
  ])('creates $expected with its missing parents', async ({ applicationId, path, expected }) => {
    const { getAppDataFolder, getOrCreateAppDataFolder, folders } = setup({
      applicationId,
      folders: ['/.apps']
    })

    expect(await getAppDataFolder(personalSpace, { path })).toBeUndefined()
    expect(folders).toEqual(['/.apps'])
    expect((await getOrCreateAppDataFolder(personalSpace, { path })).path).toBe(expected)
    expect(folders).toHaveLength(3)
  })

  it('treats a file in place of the folder as missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { getAppDataFolder, getOrCreateAppDataFolder } = setup({
      folders: ['/.apps'],
      files: ['/.apps/notes']
    })

    expect(await getAppDataFolder(personalSpace)).toBeUndefined()
    expect(warn).toHaveBeenCalledWith('/.apps/notes is a file, expected a folder')
    await expect(getOrCreateAppDataFolder(personalSpace)).rejects.toThrow()
  })

  it('passes on the error if the folder cannot be read or created', async () => {
    const { getAppDataFolder, getOrCreateAppDataFolder, webdav } = setup()
    const error = httpError(507)

    webdav.createFolder.mockRejectedValue(error)
    await expect(getOrCreateAppDataFolder(personalSpace)).rejects.toBe(error)
    webdav.getFileInfo.mockRejectedValue(error)
    await expect(getAppDataFolder(personalSpace)).rejects.toBe(error)
  })

  it.each([
    ['a share', mock<SpaceResource>({ driveType: 'share' })],
    ['a missing space', undefined]
  ])('does not support %s', async (_, space) => {
    const { getAppDataFolder, getOrCreateAppDataFolder } = setup()

    expect(await getAppDataFolder(space)).toBeUndefined()
    await expect(getOrCreateAppDataFolder(space)).rejects.toThrow()
  })

  describe('data in .space', () => {
    const legacyFolders = ['/.space', '/.space/notes', '/.space/notes/a']

    it.each(['getAppDataFolder', 'getOrCreateAppDataFolder'] as const)(
      '%s moves it to .apps once',
      async (method) => {
        const { webdav, folders, ...appDataFolder } = setup({ folders: [...legacyFolders] })

        expect((await appDataFolder[method](personalSpace, { path: 'a' })).path).toBe(
          '/.apps/notes/a'
        )
        await appDataFolder[method](personalSpace)
        expect(webdav.moveFiles).toHaveBeenCalledTimes(1)
        expect(folders.sort()).toEqual(['/.apps', '/.apps/notes', '/.apps/notes/a', '/.space'])
      }
    )

    it('stays where it is if the app has a folder in .apps already', async () => {
      const { getAppDataFolder, folders } = setup({
        folders: [...legacyFolders, '/.apps', '/.apps/notes']
      })

      expect(await getAppDataFolder(personalSpace, { path: 'a' })).toBeUndefined()
      expect((await getAppDataFolder(personalSpace)).path).toBe('/.apps/notes')
      expect(folders).toContain('/.space/notes/a')
    })

    it.each([404, 500])('is found if someone else moves it meanwhile (%i)', async (statusCode) => {
      const { getAppDataFolder, webdav, folders } = setup({ folders: [...legacyFolders] })
      webdav.moveFiles.mockImplementation(() => {
        folders.splice(0, folders.length, '/.space', '/.apps', '/.apps/notes')
        return Promise.reject(httpError(statusCode))
      })

      expect((await getAppDataFolder(personalSpace)).path).toBe('/.apps/notes')
    })

    it('is used in place if the user is not allowed to move it', async () => {
      const { getAppDataFolder, webdav } = setup({ folders: [...legacyFolders] })
      webdav.createFolder.mockRejectedValue(httpError(403))

      expect((await getAppDataFolder(projectSpace, { path: 'a' })).path).toBe('/.space/notes/a')
    })

    it('passes on any other error of the move', async () => {
      const { getAppDataFolder, webdav } = setup({ folders: [...legacyFolders] })
      const error = httpError(500)
      webdav.moveFiles.mockRejectedValue(error)

      await expect(getAppDataFolder(personalSpace)).rejects.toBe(error)
    })
  })
})

function setup({
  applicationId = 'notes',
  folders = [],
  files = []
}: { applicationId?: string; folders?: string[]; files?: string[] } = {}) {
  const mocks = defaultComponentMocks()
  const webdav = vi.mocked(mocks.$clientService.webdav)
  const exists = (path: string) => [...folders, ...files].includes(path)

  webdav.getFileInfo.mockImplementation((_, { path }) =>
    exists(path)
      ? Promise.resolve(mock<Resource>({ path, isFolder: folders.includes(path) }))
      : Promise.reject(httpError(404))
  )
  webdav.createFolder.mockImplementation((_, { path }) => {
    if (exists(path)) {
      return Promise.reject(httpError(405))
    }
    folders.push(path)
    return Promise.resolve(undefined)
  })
  webdav.moveFiles.mockImplementation((_, { path: source }, __, { path: target }) => {
    if (exists(target)) {
      return Promise.reject(httpError(412))
    }
    folders.forEach((path, i) => {
      if (path === source || path.startsWith(`${source}/`)) {
        folders[i] = path.replace(source, target)
      }
    })
    return Promise.resolve(undefined)
  })

  let appDataFolder: ReturnType<typeof useAppDataFolder>
  getComposableWrapper(
    () => {
      appDataFolder = useAppDataFolder({ applicationId })
    },
    { mocks, provide: mocks }
  )
  return { ...appDataFolder, webdav, folders }
}
