import { mock } from 'vitest-mock-extended'
import {
  IncomingShareResource,
  Resource,
  ShareSpaceResource,
  ShareTypes,
  SpaceResource
} from '@opencloud-eu/web-client'
import { getComposableWrapper, useGetMatchingSpaceMock } from '@opencloud-eu/web-test-helpers'
import { useGetMatchingSpace, useSpacesStore } from '@opencloud-eu/web-pkg'
import { useGetTransferSourceSpace } from '../../../../src/composables/spaces'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useGetMatchingSpace: vi.fn()
}))

const projectSpace = mock<SpaceResource>({ id: 'project-space' })

function shareEntry(shareTypes: number[] = []) {
  return {
    ...mock<IncomingShareResource>(),
    remoteItemId: 'remote-item-1',
    storageId: 'project-space',
    path: '/',
    name: 'Reports',
    sharedWith: [],
    shareTypes,
    sharePermissions: [],
    outgoing: false
  } as IncomingShareResource
}

describe('useGetTransferSourceSpace', () => {
  it('returns the matching space for regular resources', () => {
    getWrapper(({ getTransferSourceSpace }) => {
      expect(getTransferSourceSpace(mock<Resource>({ path: '/file.txt' }))).toBe(projectSpace)
    })
  })
  it('returns a known share space for shared with me entries', () => {
    const shareSpace = mock<ShareSpaceResource>({ id: 'remote-item-1' })
    getWrapper(({ getTransferSourceSpace }) => {
      vi.mocked(useSpacesStore().getSpace).mockReturnValue(shareSpace)
      expect(getTransferSourceSpace(shareEntry())).toBe(shareSpace)
    })
  })
  it.each([
    { shareTypes: [], driveAliasPrefix: 'share' },
    { shareTypes: [ShareTypes.remote.value], driveAliasPrefix: 'ocm-share' }
  ])(
    'creates the share space with prefix "$driveAliasPrefix" if it is not known yet',
    ({ shareTypes, driveAliasPrefix }) => {
      const shareSpace = mock<ShareSpaceResource>({ id: 'remote-item-1' })
      getWrapper(({ getTransferSourceSpace }) => {
        const spacesStore = useSpacesStore()
        vi.mocked(spacesStore.createShareSpace).mockReturnValue(shareSpace)
        expect(getTransferSourceSpace(shareEntry(shareTypes))).toBe(shareSpace)
        expect(spacesStore.createShareSpace).toHaveBeenCalledWith(
          expect.objectContaining({ id: 'remote-item-1', shareName: 'Reports', driveAliasPrefix })
        )
      })
    }
  )
})

function getWrapper(setup: (instance: ReturnType<typeof useGetTransferSourceSpace>) => void) {
  vi.mocked(useGetMatchingSpace).mockImplementation(() =>
    useGetMatchingSpaceMock({ getMatchingSpace: () => projectSpace })
  )
  getComposableWrapper(() => setup(useGetTransferSourceSpace()))
}
