import { mock } from 'vitest-mock-extended'
import { ref } from 'vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import {
  buildIncomingShareResource,
  IncomingShareResource,
  SpaceResource
} from '@opencloud-eu/web-client'
import { DriveItem } from '@opencloud-eu/web-client/graph/generated'
import { FolderLoaderSharedWithMe, type TaskContext } from '../../../../../src/services/folder'
import {
  useCapabilityStore,
  useConfigStore,
  useResourcesStore,
  useSharesStore,
  useSpacesStore,
  useUserStore,
  type AuthServiceInterface,
  type ExtensionRegistry,
  type VaultClaim,
  type VaultExtension
} from '../../../../../src/composables'

vi.mock('@opencloud-eu/web-client', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  buildIncomingShareResource: vi.fn()
}))

describe('FolderLoaderSharedWithMe', () => {
  describe('isActive', () => {
    it.each(['files-shares-with-me', 'files-guest-shares'])('is active on route "%s"', (name) => {
      const { $router } = defaultComponentMocks({
        currentRoute: mock<RouteLocationNormalizedLoaded>({ name })
      })
      expect(new FolderLoaderSharedWithMe().isActive($router)).toBeTruthy()
    })
    it.each(['files-shares-with-me', 'files-guest-shares'])(
      'is active if the context route is "%s"',
      (contextRouteName) => {
        const { $router } = defaultComponentMocks({
          currentRoute: mock<RouteLocationNormalizedLoaded>({
            name: 'some-app',
            query: { contextRouteName }
          })
        })
        expect(new FolderLoaderSharedWithMe().isActive($router)).toBeTruthy()
      }
    )
    it('is not active on other routes', () => {
      const { $router } = defaultComponentMocks({
        currentRoute: mock<RouteLocationNormalizedLoaded>({ name: 'files-guest-link', query: {} })
      })
      expect(new FolderLoaderSharedWithMe().isActive($router)).toBeFalsy()
    })
  })
  describe('getTask', () => {
    it('flags a received vault as vault', async () => {
      const vault = await loadShare({ name: 'Secrets.vault', type: 'folder' })
      expect(vault.isInVault).toBe(true)
    })
    it('does not flag other received folders', async () => {
      const folder = await loadShare({ name: 'Reports', type: 'folder' })
      expect(folder.isInVault).toBeFalsy()
    })
  })
})

async function loadShare({ name, type }: { name: string; type: string }) {
  const share = {
    id: 'share-1',
    remoteItemId: 'remote-item-1',
    path: '/',
    name,
    type,
    isFolder: type === 'folder',
    shareTypes: [],
    sharedWith: [],
    outgoing: false
  } as IncomingShareResource
  vi.mocked(buildIncomingShareResource).mockReturnValue(share)

  const vaultExtension = mock<VaultExtension>({
    type: 'vault',
    claimsPath: (space: SpaceResource) =>
      space.name.endsWith('.vault') ? mock<VaultClaim>({ vaultRoot: '/' }) : null
  })
  const extensionRegistry = mock<ExtensionRegistry>({ extensions: [ref([vaultExtension])] })

  const mocks = defaultComponentMocks()
  mocks.$clientService.graphAuthenticated.driveItems.listSharedWithMe.mockResolvedValue([
    mock<DriveItem>()
  ])

  let task!: ReturnType<FolderLoaderSharedWithMe['getTask']>
  getComposableWrapper(
    () => {
      const context: TaskContext = {
        router: mocks.$router,
        clientService: mocks.$clientService,
        resourcesStore: useResourcesStore(),
        spacesStore: useSpacesStore(),
        sharesStore: useSharesStore(),
        configStore: useConfigStore(),
        userStore: useUserStore(),
        capabilityStore: useCapabilityStore(),
        authService: mock<AuthServiceInterface>(),
        extensionRegistry
      }
      task = new FolderLoaderSharedWithMe().getTask(context)
    },
    { mocks, provide: mocks }
  )

  await task.perform(new AbortController().signal, new AbortController().signal)
  return share
}
