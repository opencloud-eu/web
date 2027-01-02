import { mock } from 'vitest-mock-extended'
import {
  GetFileActionsOptions,
  useFileActions,
  FileAction
} from '../../../../src/composables/actions'
import {
  defaultComponentMocks,
  RouteLocation,
  getComposableWrapper
} from '@opencloud-eu/web-test-helpers'
import { computed } from 'vue'
import { describe } from 'vitest'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import type { ApplicationFileExtension } from '../../../../src/apps'

const mockUseEmbedMode = vi.fn().mockReturnValue({ isEnabled: computed(() => false) })
vi.mock('../../../../src/composables/embedMode', () => ({
  useEmbedMode: vi.fn().mockImplementation(() => mockUseEmbedMode())
}))

const actionOptions: GetFileActionsOptions = {
  resources: [
    mock<Resource>({
      id: '1',
      canDownload: () => true,
      mimeType: 'text/plain',
      extension: 'txt',
      isFolder: false
    })
  ],
  space: null
}

describe('fileActions', () => {
  describe('getAllOpenWithActions', () => {
    it('should provide a list of editors', () => {
      getWrapper({
        setup: ({ getAllOpenWithActions }) => {
          const actions = getAllOpenWithActions(actionOptions)
          const editorActions = actions.filter((a) => a.name?.toString().startsWith('editor-'))
          expect(editorActions.length).toEqual(2)
        }
      })
    })
    it('should provide an empty list if embed mode is enabled', () => {
      mockUseEmbedMode.mockReturnValueOnce({
        isEnabled: computed(() => true)
      })
      getWrapper({
        setup: ({ getAllOpenWithActions }) => {
          const actions = getAllOpenWithActions(actionOptions)
          const editorActions = actions.filter((a) => a.name?.toString().startsWith('editor-'))
          expect(editorActions.length).toBeFalsy()
        }
      })
    })
  })
  describe('getEditorRoute', () => {
    it('returns null when the route does not exist', () => {
      let editorAction: FileAction
      const { mocks } = getWrapper({
        setup: ({ getAllOpenWithActions }) => {
          const actions = getAllOpenWithActions(actionOptions)
          editorAction = actions.find((a) => a.name === 'editor-external')
        }
      })
      mocks.$router.hasRoute.mockReturnValue(false)
      const result = editorAction.route({
        space: mock<SpaceResource>(),
        resources: actionOptions.resources
      })
      expect(result).toBeNull()
    })

    it('returns null when the app has no routeName and no matching app route', () => {
      let editorAction: FileAction
      const { mocks } = getWrapper({
        setup: ({ getAllOpenWithActions }) => {
          const actions = getAllOpenWithActions(actionOptions)
          editorAction = actions.find((a) => a.name === 'editor-text-editor')
        }
      })
      mocks.$router.hasRoute.mockReturnValue(false)
      const result = editorAction.route({
        space: mock<SpaceResource>(),
        resources: actionOptions.resources
      })
      expect(result).toBeNull()
    })

    it('resolves route when the route exists', () => {
      let editorAction: FileAction
      const { mocks } = getWrapper({
        setup: ({ getAllOpenWithActions }) => {
          const actions = getAllOpenWithActions(actionOptions)
          editorAction = actions.find((a) => a.name === 'editor-external')
        }
      })
      mocks.$router.hasRoute.mockReturnValue(true)

      const mockSpace = mock<SpaceResource>({
        getDriveAliasAndItem: () => 'personal/admin/test.txt'
      })

      const result = editorAction.route({
        space: mockSpace,
        resources: actionOptions.resources
      })
      expect(result).not.toBeNull()
    })

    it('returns unresolved route options so the router encodes the path', () => {
      let editorAction: FileAction
      const { mocks } = getWrapper({
        setup: ({ getAllOpenWithActions }) => {
          const actions = getAllOpenWithActions(actionOptions)
          editorAction = actions.find((a) => a.name === 'editor-text-editor')
        }
      })
      mocks.$router.hasRoute.mockReturnValue(true)

      const mockSpace = mock<SpaceResource>({
        getDriveAliasAndItem: () => 'personal/admin/ticket#1234/logs.txt'
      })
      const mockResource = mock<Resource>({
        path: '/ticket#1234/logs.txt',
        fileId: 'test-file-id'
      })

      const route = editorAction.route({
        space: mockSpace,
        resources: [mockResource]
      })

      // Resolving is left to the router. Handing it an already resolved location
      // or a pre-encoded path both break the encoding of characters like `#`.
      expect(route).toEqual(
        expect.objectContaining({
          name: 'text-editor',
          params: { driveAliasAndItem: 'personal/admin/ticket#1234/logs.txt' }
        })
      )
      expect(route).not.toHaveProperty('href')
    })
  })

  describe('extensions narrowed down with "canOpen"', () => {
    const heicResource = (hasPreview: boolean) => ({
      ...actionOptions,
      resources: [
        mock<Resource>({
          id: '1',
          canDownload: () => true,
          mimeType: 'image/heic',
          extension: 'heic',
          isFolder: false,
          hasPreview: () => hasPreview
        })
      ]
    })

    it('offers the editor for a resource the app can open', () => {
      getWrapper({
        setup: ({ getAllOpenWithActions }) => {
          const actions = getAllOpenWithActions(heicResource(true))
          expect(actions.map((a) => a.name)).toContain('editor-preview')
        }
      })
    })

    it('hides the editor for a resource the app cannot open', () => {
      getWrapper({
        setup: ({ getAllOpenWithActions }) => {
          const actions = getAllOpenWithActions(heicResource(false))
          expect(actions.map((a) => a.name)).not.toContain('editor-preview')
        }
      })
    })
  })

  describe('canOpenWhileProcessing', () => {
    const processingOptions: GetFileActionsOptions = {
      space: null,
      resources: [
        mock<Resource>({
          id: '1',
          canDownload: () => true,
          mimeType: 'text/plain',
          extension: 'txt',
          isFolder: false,
          processing: true
        })
      ]
    }

    function withProcessingSupport(apps: string[]) {
      return defaultFileExtensions.map((fileExtension) => ({
        ...fileExtension,
        canOpenWhileProcessing: apps.includes(fileExtension.app)
      }))
    }

    it('is true when the default app can open files that are being processed', () => {
      getWrapper({
        fileExtensions: withProcessingSupport(['text-editor']),
        setup: ({ canOpenWhileProcessing, getDefaultAction }) => {
          expect(getDefaultAction(processingOptions).name).toBe('editor-text-editor')
          expect(canOpenWhileProcessing(processingOptions)).toBe(true)
        }
      })
    })

    it('is false when only another app than the default one can open them', () => {
      getWrapper({
        fileExtensions: withProcessingSupport(['external']),
        setup: ({ canOpenWhileProcessing }) => {
          expect(canOpenWhileProcessing(processingOptions)).toBe(false)
        }
      })
    })

    it('is false without an app for the file', () => {
      getWrapper({
        fileExtensions: withProcessingSupport(['text-editor', 'external', 'preview']),
        setup: ({ canOpenWhileProcessing }) => {
          const resource = mock<Resource>({
            id: '2',
            canDownload: () => true,
            mimeType: 'application/octet-stream',
            extension: 'bin',
            isFolder: false,
            processing: true
          })
          expect(canOpenWhileProcessing({ space: null, resources: [resource] })).toBe(false)
        }
      })
    })
  })

  describe('secure view context', () => {
    describe('getAllOpenWithActions', () => {
      it('only displays editors that support secure view', () => {
        getWrapper({
          setup: ({ getAllOpenWithActions }) => {
            const actions = getAllOpenWithActions({
              ...actionOptions,
              resources: [
                mock<Resource>({
                  id: '1',
                  canDownload: () => false,
                  mimeType: 'text/plain',
                  extension: 'txt',
                  isFolder: false
                })
              ]
            })
            const editorActions = actions.filter((a) => a.name?.toString().startsWith('editor-'))
            expect(editorActions.length).toEqual(1)
            expect(editorActions[0].name).toEqual('editor-external')
          }
        })
      })
    })
  })
})

const defaultFileExtensions: ApplicationFileExtension[] = [
  {
    app: 'text-editor',
    extension: 'txt',
    hasPriority: false
  },
  {
    app: 'external',
    label: 'Open in Collabora',
    mimeType: 'text/plain',
    routeName: 'external-apps',
    icon: 'https://host.docker.internal:9980/favicon.ico',
    name: 'Collabora',
    hasPriority: false,
    secureView: true
  },
  {
    app: 'preview',
    mimeType: 'image/heic',
    routeName: 'preview-media',
    hasPriority: false,
    canOpen: (resource: Resource) => resource.hasPreview()
  }
]

function getWrapper({
  setup,
  fileExtensions = defaultFileExtensions
}: {
  setup: (instance: ReturnType<typeof useFileActions>) => void
  fileExtensions?: ApplicationFileExtension[]
}) {
  const mocks = {
    ...defaultComponentMocks({
      currentRoute: mock<RouteLocation>({ name: 'files-spaces-generic', path: '/files' })
    })
  }
  return {
    mocks,
    wrapper: getComposableWrapper(
      () => {
        const instance = useFileActions()
        setup(instance)
      },
      {
        mocks,
        provide: mocks,
        pluginOptions: {
          piniaOptions: {
            appsState: {
              apps: {
                'text-editor': {
                  defaultExtension: 'txt',
                  icon: 'file-text',
                  name: 'Text Editor',
                  id: 'text-editor',
                  color: '#0D856F',
                  extensions: [
                    {
                      extension: 'txt'
                    }
                  ]
                },
                external: {
                  defaultExtension: '',
                  icon: 'puzzle',
                  name: 'External',
                  id: 'external'
                },
                preview: {
                  defaultExtension: '',
                  icon: 'eye',
                  name: 'Preview',
                  id: 'preview'
                }
              },
              fileExtensions
            }
          }
        }
      }
    )
  }
}
