import { createPinia, setActivePinia } from 'pinia'
import { mock } from 'vitest-mock-extended'
import { computed, unref } from 'vue'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { WebDAV } from '@opencloud-eu/web-client/webdav'
import { useResourcesStore } from '../../../../src/composables/piniaStores/resources'
import { buildFilePreviewCacheKey, cacheService, eventBus } from '../../../../src/services'

describe('useResourcesStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    cacheService.filePreview.clear()
    window.localStorage.clear()
  })

  describe('loadAncestorMetaData', () => {
    const space = mock<SpaceResource>({ id: 'storage$space' })

    const getClient = () =>
      mock<WebDAV>({
        getFileInfo: vi.fn().mockImplementation((_space, { path }) =>
          Promise.resolve(
            mock<Resource>({
              fileId: `id-of-${path}`,
              parentFolderId: 'parent',
              shareTypes: []
            })
          )
        )
      })

    it('stats every ancestor of the folder', async () => {
      const store = useResourcesStore()
      const client = getClient()

      await store.loadAncestorMetaData({
        folder: mock<Resource>({ path: '/a/b/c', fileId: 'id-of-/a/b/c' }),
        space,
        client
      })

      const statted = vi.mocked(client.getFileInfo).mock.calls.map(([, ref]) => ref.path)
      // the root is filled in from the space, not statted
      expect(statted).toEqual(['/a/b', '/a'])
      expect(store.ancestorMetaData['/a/b'].id).toBe('id-of-/a/b')
      expect(store.ancestorMetaData['/a/b/c'].id).toBe('id-of-/a/b/c')
    })

    it('reuses what it already knows about the same space', async () => {
      const store = useResourcesStore()
      await store.loadAncestorMetaData({
        folder: mock<Resource>({ path: '/a/b', fileId: 'id-of-/a/b' }),
        space,
        client: getClient()
      })

      const client = getClient()
      await store.loadAncestorMetaData({
        folder: mock<Resource>({ path: '/a/b/c', fileId: 'id-of-/a/b/c' }),
        space,
        client
      })

      const statted = vi.mocked(client.getFileInfo).mock.calls.map(([, ref]) => ref.path)
      expect(statted).toEqual([])
    })
  })

  describe('preview releasing', () => {
    const file = mock<Resource>({ id: '1', name: 'file.png', type: 'file' })

    it('drops cached previews of removed resources, for all dimensions', () => {
      const store = useResourcesStore()
      store.setResources([file])
      cacheService.filePreview.set(
        buildFilePreviewCacheKey('1', [36, 36]),
        { src: 'blob:thumbnail-1' },
        0
      )
      cacheService.filePreview.set(
        buildFilePreviewCacheKey('1', [1200, 1200]),
        { src: 'blob:preview-1' },
        0
      )

      store.removeResources([file])

      expect(cacheService.filePreview.keys()).toEqual([])
    })

    it('keeps cached previews when the resource list is cleared', () => {
      const store = useResourcesStore()
      store.setResources([file])
      cacheService.filePreview.set(buildFilePreviewCacheKey('1'), { src: 'blob:preview-1' }, 0)

      store.clearResourceList()

      expect(cacheService.filePreview.get(buildFilePreviewCacheKey('1'))).toEqual({
        src: 'blob:preview-1'
      })
    })
  })

  describe('removing selected resources', () => {
    const fileX = mock<Resource>({ id: '1', name: 'x.txt', type: 'file' })
    const fileY = mock<Resource>({ id: '2', name: 'y.txt', type: 'file' })

    function setupStore() {
      const store = useResourcesStore()
      store.setResources([fileX, fileY])
      store.addSelection('1')
      return store
    }

    it('removes them from the selection', () => {
      const store = setupStore()

      store.removeResources([fileX])

      expect(store.selectedIds).toEqual([])
    })

    it('does not select them again when they get added back', () => {
      const store = setupStore()
      store.removeResources([fileX])
      store.addSelection('2')

      store.upsertResource(fileX)

      expect(store.selectedResources).toEqual([fileY])
    })

    it('resets the latest selected resource and the shift selection anchor', () => {
      const store = setupStore()
      const publishSpy = vi.spyOn(eventBus, 'publish')

      store.removeResources([fileX])

      expect(store.latestSelectedId).toBeNull()
      expect(publishSpy).toHaveBeenCalledWith('app.files.shiftAnchor.reset')
    })

    it('resets the latest selected resource when it is removed without being selected', () => {
      const store = setupStore()
      store.removeSelection('2')
      const publishSpy = vi.spyOn(eventBus, 'publish')

      store.removeResources([fileY])

      expect(store.selectedIds).toEqual(['1'])
      expect(store.latestSelectedId).toBeNull()
      expect(publishSpy).toHaveBeenCalledWith('app.files.shiftAnchor.reset')
    })

    it('keeps the selection when unselected resources get removed', () => {
      const store = setupStore()
      const publishSpy = vi.spyOn(eventBus, 'publish')

      store.removeResources([fileY])

      expect(store.selectedIds).toEqual(['1'])
      expect(store.latestSelectedId).toBe('1')
      expect(publishSpy).not.toHaveBeenCalledWith('app.files.shiftAnchor.reset')
    })
  })

  describe('resourcesLoading', () => {
    it('stays true until all overlapping loads have finished', () => {
      const store = useResourcesStore()
      expect(store.resourcesLoading).toBe(false)

      store.startResourcesLoading()
      store.startResourcesLoading()
      store.finishResourcesLoading()
      expect(store.resourcesLoading).toBe(true)

      store.finishResourcesLoading()
      expect(store.resourcesLoading).toBe(false)
    })
  })

  describe('upsertResources', () => {
    it('replaces resources with the same path and appends new ones', () => {
      const store = useResourcesStore()
      const a = { id: 'a', path: '/a', etag: '1' } as Resource
      const b = { id: 'b', path: '/b', etag: '1' } as Resource
      store.initResourceList({ currentFolder: null, resources: [a, b] })

      const updatedA = { ...a, etag: '2' }
      const c = { id: 'c', path: '/c', etag: '1' } as Resource
      store.upsertResources([updatedA, c])

      expect(store.resources).toEqual([b, updatedA, c])
    })
  })

  describe('updateResourceField', () => {
    it('updates the current folder reactively if the id matches', () => {
      const store = useResourcesStore()
      store.setCurrentFolder({ id: '1', starred: false } as Resource)
      const isStarred = computed(() => store.currentFolder.starred)
      expect(unref(isStarred)).toBe(false)

      store.updateResourceField({ id: '1', field: 'starred', value: true })

      expect(unref(isStarred)).toBe(true)
    })

    it('does not update the current folder if the id does not match', () => {
      const store = useResourcesStore()
      store.setCurrentFolder({ id: '1', starred: false } as Resource)
      store.setResources([{ id: '2', starred: false } as Resource])

      store.updateResourceField({ id: '2', field: 'starred', value: true })

      expect(store.currentFolder.starred).toBe(false)
      expect(store.resources[0].starred).toBe(true)
    })

    it('updates both the current folder and a resource with the same id', () => {
      const store = useResourcesStore()
      store.setCurrentFolder({ id: '1', starred: false } as Resource)
      store.setResources([{ id: '1', starred: false } as Resource])

      store.updateResourceField({ id: '1', field: 'starred', value: true })

      expect(store.currentFolder.starred).toBe(true)
      expect(store.resources[0].starred).toBe(true)
    })

    it('does not update a current folder without id', () => {
      const store = useResourcesStore()
      store.setCurrentFolder({ starred: false } as Resource)

      store.updateResourceField({ id: undefined, field: 'starred', value: true })

      expect(store.currentFolder.starred).toBe(false)
    })
  })

  describe('view options', () => {
    const viewOptions = [
      { key: 'oc_hiddenFilesShown', option: 'areHiddenFilesShown', defaultValue: false },
      { key: 'oc_fileExtensionsShown', option: 'areFileExtensionsShown', defaultValue: true },
      { key: 'oc_webDavDetailsShown', option: 'areWebDavDetailsShown', defaultValue: false },
      { key: 'oc_disabledSpacesShown', option: 'areDisabledSpacesShown', defaultValue: true },
      { key: 'oc_emptyTrashesShown', option: 'areEmptyTrashesShown', defaultValue: true },
      { key: 'oc_foldersSortedFirst', option: 'areFoldersSortedFirst', defaultValue: true }
    ] as const

    it.each(viewOptions)('$option defaults to $defaultValue', ({ option, defaultValue }) => {
      const store = useResourcesStore()

      expect(store[option]).toBe(defaultValue)
    })

    it.each(viewOptions)('$option reads the stored value', ({ key, option, defaultValue }) => {
      window.localStorage.setItem(key, (!defaultValue).toString())

      const store = useResourcesStore()

      expect(store[option]).toBe(!defaultValue)
    })
  })

  describe('hiding hidden files', () => {
    const visibleFile = mock<Resource>({ id: '1', name: 'file.txt', type: 'file' })
    const hiddenFile = mock<Resource>({ id: '2', name: '.hidden', type: 'file' })
    const hiddenFolder = mock<Resource>({ id: '3', name: '.config', type: 'folder' })

    function setupStore() {
      const store = useResourcesStore()
      store.setAreHiddenFilesShown(true)
      store.setResources([visibleFile, hiddenFile, hiddenFolder])
      store.setSelection(['1', '2', '3'])
      return store
    }

    it('removes no longer shown resources from the selection', () => {
      const store = setupStore()

      store.setAreHiddenFilesShown(false)

      expect(store.selectedIds).toEqual(['1'])
      expect(store.selectedResources).toEqual([visibleFile])
    })

    it('resets the shift selection anchor', () => {
      const store = setupStore()
      const publishSpy = vi.spyOn(eventBus, 'publish')

      store.setAreHiddenFilesShown(false)

      expect(publishSpy).toHaveBeenCalledWith('app.files.shiftAnchor.reset')
    })

    it('keeps the selection and the shift selection anchor if no hidden resource is selected', () => {
      const store = setupStore()
      store.setSelection(['1'])
      store.setLastSelectedId('1')
      const publishSpy = vi.spyOn(eventBus, 'publish')

      store.setAreHiddenFilesShown(false)

      expect(store.selectedIds).toEqual(['1'])
      expect(publishSpy).not.toHaveBeenCalledWith('app.files.shiftAnchor.reset')
    })

    it('resets the latest selected resource if it is no longer shown', () => {
      const store = setupStore()
      store.setLastSelectedId('2')

      store.setAreHiddenFilesShown(false)

      expect(store.latestSelectedId).toBeNull()
    })

    it('keeps the latest selected resource if it is still shown', () => {
      const store = setupStore()
      store.setLastSelectedId('1')

      store.setAreHiddenFilesShown(false)

      expect(store.latestSelectedId).toBe('1')
    })
  })
})
