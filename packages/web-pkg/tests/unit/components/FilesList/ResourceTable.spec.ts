import { DateTime } from 'luxon'
import { getTagColorIndex } from '@opencloud-eu/design-system/helpers'
import { OcTag } from '@opencloud-eu/design-system/components'
import ResourceTable from '../../../../src/components/FilesList/ResourceTable.vue'
import {
  extractDomSelector,
  IncomingShareResource,
  OutgoingShareResource,
  Resource,
  ShareTypes,
  SpaceResource
} from '@opencloud-eu/web-client'
import { defaultPlugins, mount, PartialComponentProps } from '@opencloud-eu/web-test-helpers'
import {
  CapabilityStore,
  useResourcesStore,
  useSideBar
} from '../../../../src/composables/piniaStores'
import { useExtensionRegistry, useFileActions } from '../../../../src/composables'
import {
  resourceDragDataType,
  useCanBeOpenedWithSecureView,
  ResourceIndicator
} from '../../../../src/composables/resources'
import { mock } from 'vitest-mock-extended'
import { computed, nextTick } from 'vue'
import { Identity } from '@opencloud-eu/web-client/graph/generated'
import { describe } from 'vitest'
import { FileAction } from '../../../../src/composables/actions/types'
import {
  disabledSort,
  filesSortFields,
  nameSort,
  sharesSortFields
} from '../../../../src/helpers/ui/sortFields'

const mockUseEmbedMode = vi.fn().mockReturnValue({
  isLocationPicker: computed(() => false),
  isFilePicker: computed(() => false),
  isEnabled: computed(() => false)
})

vi.mock('../../../../src/helpers/contextMenuDropdown')
vi.mock('../../../../src/composables/embedMode', () => ({
  useEmbedMode: vi.fn().mockImplementation(() => mockUseEmbedMode())
}))

vi.mock('../../../../src/composables/resources', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useCanBeOpenedWithSecureView: vi.fn()
}))

vi.mock('../../../../src/composables', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useExtensionRegistry: vi.fn()
}))

vi.mock('../../../../src/composables/actions/useFileActions', () => ({
  useFileActions: vi.fn()
}))

const router = {
  push: vi.fn(),
  afterEach: vi.fn(),
  currentRoute: {
    name: 'some-route-name',
    query: {},
    params: {
      driveAliasAndItem: ''
    }
  },
  resolve: (r: { name: string }) => {
    return { href: r.name }
  }
}

const getCurrentDate = () => {
  return DateTime.fromJSDate(new Date()).minus({ days: 1 }).toFormat('EEE, dd MMM yyyy HH:mm:ss')
}

const fields = ['name', 'size', 'mdate', 'sdate', 'ddate', 'actions', 'sharedBy', 'sharedWith']

const sharedWith = [
  {
    id: 'bob',
    displayName: 'Bob',
    shareType: ShareTypes.user.value
  },
  {
    id: 'marie',
    displayName: 'Marie',
    shareType: ShareTypes.user.value
  },
  {
    id: 'john',
    displayName: 'John Richards Emperor of long names',
    shareType: ShareTypes.user.value
  }
] as Array<{ shareType: number } & Identity>

const owner = {
  id: 'bob',
  displayName: 'Bob'
} as Resource['owner']

const sharedBy = [
  {
    id: 'bob',
    displayName: 'Bob'
  }
] as Identity[]

const indicators = [
  {
    id: 'files-sharing',
    label: 'Shared with other people',
    icon: 'group',
    handler: (resource) => alert(`Resource: ${resource.name}`)
  },
  {
    id: 'file-link',
    label: 'Shared via link',
    icon: 'link'
  }
] as ResourceIndicator[]

const resourcesWithAllFields = [
  {
    id: 'forest',
    driveId: 'forest',
    name: 'forest.jpg',
    path: 'images/nature/forest.jpg',
    extension: 'jpg',
    thumbnail: 'https://cdn.pixabay.com/photo/2015/09/09/16/05/forest-931706_960_720.jpg',
    indicators,
    isFolder: false,
    type: 'file',
    tags: ['space', 'tag', 'moon'],
    size: '111000234',
    mdate: getCurrentDate(),
    sdate: getCurrentDate(),
    ddate: getCurrentDate(),
    owner,
    sharedBy,
    sharedWith,
    hidden: false,
    syncEnabled: true,
    outgoing: false,
    shareRoles: [],
    sharePermissions: [],
    shareTypes: [],
    canRename: vi.fn(),
    getDomSelector: () => extractDomSelector('forest'),
    canDownload: () => true
  },
  {
    id: 'notes',
    driveId: 'notes',
    name: 'notes.txt',
    path: '/Documents/notes.txt',
    extension: 'txt',
    indicators,
    isFolder: false,
    type: 'file',
    size: 'big',
    tags: ['space', 'tag'],
    mdate: getCurrentDate(),
    sdate: getCurrentDate(),
    owner,
    sharedBy,
    sharedWith,
    hidden: false,
    syncEnabled: true,
    outgoing: false,
    shareRoles: [],
    sharePermissions: [],
    shareTypes: [],
    canRename: vi.fn(),
    getDomSelector: () => extractDomSelector('notes'),
    canDownload: () => true
  },
  {
    id: 'documents',
    driveId: 'documents',
    name: 'Documents',
    path: '/Documents',
    isFolder: true,
    type: 'folder',
    size: '-1',
    tags: [],
    mdate: getCurrentDate(),
    sdate: getCurrentDate(),
    owner,
    sharedBy,
    sharedWith,
    hidden: false,
    syncEnabled: true,
    outgoing: false,
    shareRoles: [],
    sharePermissions: [],
    shareTypes: [],
    canRename: vi.fn(),
    getDomSelector: () => extractDomSelector('documents'),
    canDownload: () => true
  },
  {
    id: 'another-one==',
    driveId: 'another-one==',
    name: 'Another one',
    path: '/Another one',
    indicators,
    isFolder: true,
    type: 'folder',
    size: '237895',
    mdate: getCurrentDate(),
    sdate: getCurrentDate(),
    owner,
    sharedBy,
    sharedWith,
    hidden: false,
    syncEnabled: true,
    outgoing: false,
    shareRoles: [],
    sharePermissions: [],
    shareTypes: [],
    tags: [],
    canRename: vi.fn(),
    getDomSelector: () => extractDomSelector('another-one=='),
    canDownload: () => true
  },
  {
    id: 'in-delete-queue==',
    driveId: 'another-one==',
    name: 'In delete queue',
    path: '/In delete queue',
    indicators,
    isFolder: true,
    type: 'folder',
    size: '237895',
    mdate: getCurrentDate(),
    sdate: getCurrentDate(),
    owner,
    sharedBy,
    sharedWith,
    hidden: false,
    syncEnabled: true,
    outgoing: false,
    shareRoles: [],
    sharePermissions: [],
    shareTypes: [],
    tags: [],
    canRename: vi.fn(),
    getDomSelector: () => extractDomSelector('in-delete-queue=='),
    canDownload: () => true
  }
] as IncomingShareResource[]

const processingResourcesWithAllFields = [
  {
    id: 'rainforest',
    driveId: 'rainforest',
    name: 'rainforest.jpg',
    path: 'images/nature/rainforest.jpg',
    extension: 'jpg',
    thumbnail: 'https://cdn.pixabay.com/photo/2015/09/09/16/05/forest-931706_960_720.jpg',
    indicators,
    isFolder: false,
    type: 'file',
    tags: ['space', 'tag', 'moon'],
    size: '111000234',
    mdate: getCurrentDate(),
    sdate: getCurrentDate(),
    ddate: getCurrentDate(),
    owner,
    sharedBy,
    sharedWith,
    hidden: false,
    syncEnabled: true,
    outgoing: false,
    shareRoles: [],
    sharePermissions: [],
    shareTypes: [],
    canRename: vi.fn(),
    getDomSelector: () => extractDomSelector('forest'),
    canDownload: () => true,
    processing: true
  },
  {
    id: 'personalnotes',
    driveId: 'personalnotes',
    name: 'personalnotes.txt',
    path: '/Documents/personalnotes.txt',
    extension: 'txt',
    isFolder: false,
    type: 'file',
    size: 'big',
    tags: ['space', 'tag'],
    mdate: getCurrentDate(),
    sdate: getCurrentDate(),
    owner,
    sharedBy,
    sharedWith,
    hidden: false,
    syncEnabled: true,
    outgoing: false,
    shareRoles: [],
    sharePermissions: [],
    shareTypes: [],
    canRename: vi.fn(),
    getDomSelector: () => extractDomSelector('notes'),
    canDownload: () => true,
    processing: true
  }
] as IncomingShareResource[]

describe('ResourceTable', () => {
  it('displays all known fields of the resources', () => {
    const { wrapper } = getMountedWrapper()
    for (const field of fields) {
      expect(wrapper.findAll('.oc-table-header-cell-' + field).length).toEqual(1)
      expect(wrapper.findAll('.oc-table-data-cell-' + field).length).toEqual(
        resourcesWithAllFields.length
      )
    }
  })

  it('accepts resourceDomId closure', () => {
    const { wrapper } = getMountedWrapper({
      props: {
        resourceDomSelector: (resource: Resource) => ['custom', resource.getDomSelector()].join('-')
      }
    })
    resourcesWithAllFields.slice(0, -1).forEach((resource) => {
      ;['.oc-tbody-tr', '#resource-table-select'].forEach((baseSelector) => {
        expect(
          wrapper.find([baseSelector, 'custom', resource.getDomSelector()].join('-')).exists()
        ).toBeTruthy()
      })
    })
  })

  it('formats the resource size to a human readable format', () => {
    const { wrapper } = getMountedWrapper()
    expect(wrapper.find('.oc-tbody-tr-forest .oc-table-data-cell-size').text()).toEqual('111 MB')
    expect(wrapper.find('.oc-tbody-tr-documents .oc-table-data-cell-size').text()).toEqual('--')
    expect(wrapper.find('.oc-tbody-tr-notes .oc-table-data-cell-size').text()).toEqual('?')
  })

  describe('resource selection', () => {
    it('adds resources to selection model via checkboxes', async () => {
      const { wrapper } = getMountedWrapper()
      await wrapper.find('.resource-table-select-all .oc-checkbox').trigger('click')
      await wrapper.find('.oc-tbody-tr-documents .oc-checkbox').trigger('click')
      expect(wrapper.emitted('update:selectedIds').length).toBe(2)
    })
    it('does not add resources that are disabled to selection model via checkboxes', async () => {
      const { wrapper } = getMountedWrapper({ addProcessingResources: true })
      await wrapper.find('.resource-table-select-all .oc-checkbox').trigger('click')
      expect(wrapper.emitted('update:selectedIds')[0][0]).not.toContain(
        processingResourcesWithAllFields[0].id
      )
      expect(wrapper.emitted('update:selectedIds')[0][0]).not.toContain(
        processingResourcesWithAllFields[1].id
      )
    })
    it('should replace checkbox with spinner when resource is in delete queue', () => {
      const { wrapper } = getMountedWrapper()
      expect(wrapper.find('.oc-tbody-tr-in-delete-queue .oc-checkbox').exists()).toBe(false)
      expect(wrapper.find('.oc-tbody-tr-in-delete-queue .oc-spinner').exists()).toBe(true)
    })

    describe('all rows already selected', () => {
      it('de-selects all resources via the select-all checkbox', async () => {
        const { wrapper } = getMountedWrapper({
          deleteQueue: [],
          selectedIds: resourcesWithAllFields.map((resource) => resource.id),
          props: {
            resources: resourcesWithAllFields
          }
        })

        await wrapper.find('.resource-table-select-all .oc-checkbox').trigger('click')
        expect(wrapper.emitted<string>('update:selectedIds')[0][0].length).toBe(0)
      })
    })

    describe('embed mode file types', () => {
      it('does not set folders disabled ', async () => {
        mockUseEmbedMode.mockReturnValue({
          isEnabled: computed(() => true),
          fileTypes: computed(() => ['txt'])
        })

        const { wrapper } = getMountedWrapper()
        const trFolder = await wrapper.find('.oc-tbody-tr-documents')
        expect(trFolder.attributes('class').includes('oc-table-disabled')).toBeFalsy()
      })
      it('sets files disabled if does not occur in it', async () => {
        mockUseEmbedMode.mockReturnValue({
          isEnabled: computed(() => true),
          fileTypes: computed(() => ['txt'])
        })

        const { wrapper } = getMountedWrapper()
        const trTxt = await wrapper.find('.oc-tbody-tr-notes')
        const trJpg = await wrapper.find('.oc-tbody-tr-forest')
        expect(trTxt.attributes('class').includes('oc-table-disabled')).toBeFalsy()
        expect(trJpg.attributes('class').includes('oc-table-disabled')).toBeTruthy()
      })
      it.each([
        { fileTypes: ['txt'], extension: 'TXT', mimeType: undefined },
        { fileTypes: ['TXT'], extension: 'txt', mimeType: undefined },
        { fileTypes: ['text/plain'], extension: 'md', mimeType: 'Text/Plain' }
      ])(
        'matches file types case-insensitively ($fileTypes, $extension, $mimeType)',
        ({ fileTypes, extension, mimeType }) => {
          mockUseEmbedMode.mockReturnValue({
            isEnabled: computed(() => true),
            fileTypes: computed(() => fileTypes)
          })

          const resources = resourcesWithAllFields.map((resource) =>
            resource.id === 'notes' ? { ...resource, extension, mimeType } : resource
          )
          const { wrapper } = getMountedWrapper({ resources })
          const trTxt = wrapper.find('.oc-tbody-tr-notes')
          const trJpg = wrapper.find('.oc-tbody-tr-forest')
          expect(trTxt.attributes('class').includes('oc-table-disabled')).toBeFalsy()
          expect(trJpg.attributes('class').includes('oc-table-disabled')).toBeTruthy()
        }
      )
    })

    describe('embed mode location target', () => {
      it('should not hide checkboxes when embed mode does not have location as target', () => {
        mockUseEmbedMode.mockReturnValue({
          isLocationPicker: computed(() => false)
        })

        const { wrapper } = getMountedWrapper()

        expect(wrapper.find('.resource-table-select-all').exists()).toBe(true)
        expect(wrapper.find('.resource-table-select-all .oc-checkbox').exists()).toBe(true)
      })
      it('should not hide checkboxes when embed mode does not have file as target', () => {
        mockUseEmbedMode.mockReturnValue({
          isFilePicker: computed(() => false)
        })

        const { wrapper } = getMountedWrapper()

        expect(wrapper.find('.resource-table-select-all').exists()).toBe(true)
        expect(wrapper.find('.resource-table-select-all .oc-checkbox').exists()).toBe(true)
      })

      it('should hide checkboxes when embed mode has location as target', () => {
        mockUseEmbedMode.mockReturnValue({
          isLocationPicker: computed(() => true)
        })

        const { wrapper } = getMountedWrapper()

        expect(wrapper.find('.resource-table-select-all').exists()).toBe(false)
        expect(wrapper.find('.resource-table-select-all .oc-checkbox').exists()).toBe(false)
      })
      it('should hide checkboxes when embed mode has file as target', () => {
        mockUseEmbedMode.mockReturnValue({
          isFilePicker: computed(() => true)
        })

        const { wrapper } = getMountedWrapper()

        expect(wrapper.find('.resource-table-select-all').exists()).toBe(false)
        expect(wrapper.find('.resource-table-select-all .oc-checkbox').exists()).toBe(false)
      })
    })
  })

  describe('resource activation', () => {
    it('emits fileClick upon clicking on a resource name', async () => {
      const { wrapper } = getMountedWrapper()
      const tr = await wrapper.find('.oc-tbody-tr-forest .oc-resource-name')
      await tr.trigger('click')

      expect(
        wrapper.emitted<{ resources: Resource[] }[]>('fileClick')[0][0].resources[0].name
      ).toMatch('forest.jpg')
    })

    it('does not emit fileClick upon clicking on a disabled resource name', async () => {
      const { wrapper } = getMountedWrapper({ addProcessingResources: true })
      const tr = await wrapper.find('.oc-tbody-tr-rainforest .oc-resource-name')
      await tr.trigger('click')

      expect(wrapper.emitted().fileClick).toBeUndefined()
    })

    describe('of a file being processed whose default app can open it', () => {
      it('emits fileClick upon clicking on its name', async () => {
        const { wrapper } = getMountedWrapper({
          addProcessingResources: true,
          canOpenWhileProcessing: true
        })
        await wrapper.find('.oc-tbody-tr-rainforest .oc-resource-name').trigger('click')

        expect(
          wrapper.emitted<{ resources: Resource[] }[]>('fileClick')[0][0].resources[0].id
        ).toBe('rainforest')
      })

      it('lets the name take clicks within the disabled row', () => {
        const { wrapper } = getMountedWrapper({
          addProcessingResources: true,
          canOpenWhileProcessing: true
        })
        const row = wrapper.find('.oc-tbody-tr-rainforest')

        expect(row.classes()).toContain('oc-table-disabled')
        expect(row.classes()).toContain('pointer-events-none')
        expect(row.find('.oc-resource-link').classes()).toContain('pointer-events-auto')
        expect(wrapper.find('.oc-tbody-tr-forest .oc-resource-link').classes()).not.toContain(
          'pointer-events-auto'
        )
      })

      it('keeps the row disabled for the selection and the context menu', async () => {
        const { wrapper } = getMountedWrapper({
          addProcessingResources: true,
          canOpenWhileProcessing: true
        })
        await wrapper.find('.oc-tbody-tr-rainforest .oc-table-data-cell-size').trigger('click')
        await wrapper.find('.oc-tbody-tr-rainforest').trigger('contextmenu')

        expect(wrapper.emitted('update:selectedIds')).toBeUndefined()
      })
    })

    it('does not emit fileClick upon clicking on the name of a file being processed in a deletion', async () => {
      const { wrapper } = getMountedWrapper({
        addProcessingResources: true,
        canOpenWhileProcessing: true,
        deleteQueue: ['rainforest']
      })
      await wrapper.find('.oc-tbody-tr-rainforest .oc-resource-name').trigger('click')

      expect(wrapper.emitted().fileClick).toBeUndefined()
    })

    it('does not emit fileClick upon clicking on a resource when embed mode is enabled', async () => {
      mockUseEmbedMode.mockReturnValue({
        isEnabled: computed(() => true)
      })
      const { wrapper } = getMountedWrapper()
      const tr = await wrapper.find('.oc-tbody-tr-forest .oc-resource-name')
      await tr.trigger('click')
      expect(wrapper.emitted().fileClick).toBeUndefined()
    })

    it('does not emit fileClick event if file can not be opened via secure view', async () => {
      const { wrapper } = getMountedWrapper({
        canBeOpenedWithSecureView: false,
        resources: [
          {
            ...resourcesWithAllFields[0],
            isFolder: false,
            canDownload: () => false
          }
        ]
      })
      const tr = await wrapper.find('.oc-tbody-tr-forest .oc-resource-name')
      await tr.trigger('click')
      expect(wrapper.emitted().fileClick).toBeUndefined()
    })
  })

  describe('resource details', () => {
    it('emits select event when clicking on the row', async () => {
      const { wrapper } = getMountedWrapper()
      const tableRow = await wrapper.find('.oc-tbody-tr-forest .oc-table-data-cell-size')
      await tableRow.trigger('click')
      expect(wrapper.emitted('update:selectedIds')).toBeTruthy()
    })

    it('does not emit select event when a link in the row already handled the click', async () => {
      const { wrapper } = getMountedWrapper()
      const tableCell = wrapper.find('.oc-tbody-tr-forest .oc-table-data-cell-size')
      tableCell.element.addEventListener('click', (event) => event.preventDefault())
      await tableCell.trigger('click')
      expect(wrapper.emitted('update:selectedIds')).toBeUndefined()
    })

    it('does not emit select event when clicking on the row of a disabled resource', async () => {
      const { wrapper } = getMountedWrapper({ addProcessingResources: true })
      const tableRow = await wrapper.find('.oc-tbody-tr-rainforest .oc-table-data-cell-size')
      await tableRow.trigger('click')

      expect(wrapper.emitted('update:selectedIds')).toBeUndefined()
    })

    it('should disable resource when it is in delete queue', () => {
      const { wrapper } = getMountedWrapper()
      expect(wrapper.find('.oc-tbody-tr-in-delete-queue.oc-table-disabled').exists()).toBe(true)
    })

    it('should not emit select event when clicking on the row of an already selected resource', async () => {
      const { wrapper } = getMountedWrapper({ selectedIds: ['forest'] })
      const tableRow = wrapper.find('.oc-tbody-tr-forest .oc-table-data-cell-size')
      await tableRow.trigger('click')

      expect(wrapper.emitted('update:selectedIds')).toBeUndefined()
    })
  })

  describe('context menu', () => {
    it('emits select event on contextmenu click', async () => {
      const { wrapper } = getMountedWrapper()
      vi.spyOn(document, 'getElementById').mockImplementation(() => ({}) as HTMLElement)
      await wrapper.find('.oc-tbody-tr').trigger('contextmenu')
      expect(wrapper.emitted('update:selectedIds').length).toBe(1)
    })

    it('does not emit select event on contextmenu click of disabled resource', async () => {
      const { wrapper } = getMountedWrapper({ addProcessingResources: true })
      await wrapper.find('.oc-tbody-tr-rainforest').trigger('contextmenu')
      expect(wrapper.emitted('update:selectedIds')).toBeUndefined()
    })

    it('emits select event on clicking the three-dot icon in table row', async () => {
      const { wrapper } = getMountedWrapper()
      await wrapper
        .find('.oc-table-data-cell-actions .resource-table-btn-action-dropdown')
        .trigger('click')
      expect(wrapper.emitted('update:selectedIds').length).toBe(1)
    })

    it('does not show the three-dot icon in table row of a disabled resource', () => {
      const { wrapper } = getMountedWrapper({ addProcessingResources: true })
      expect(
        wrapper
          .find(
            '.oc-tbody-tr-rainforest .oc-table-data-cell-actions .resource-table-btn-action-dropdown'
          )
          .exists()
      ).toBeFalsy()
    })

    it('keeps the row, so an open context menu stays open, when its resource changed', async () => {
      const resource = { ...resourcesWithAllFields[0], etag: 'old' }
      const { wrapper } = getMountedWrapper({ resources: [resource] })
      const row = wrapper.find('.oc-tbody-tr').element

      await wrapper.setProps({ resources: [{ ...resource, etag: 'new' }] })

      expect(wrapper.find('.oc-tbody-tr').element).toBe(row)
      expect(wrapper.emitted('itemVisible').at(-1)).toEqual([
        expect.objectContaining({ etag: 'new' })
      ])
    })

    it('removes invalid chars from item ids for usage in html template', async () => {
      const { wrapper } = getMountedWrapper()
      const contextMenuTriggers = await wrapper.findAll('.resource-table-btn-action-dropdown')
      for (let i = 0; i < contextMenuTriggers.length; i++) {
        const id = contextMenuTriggers.at(i).attributes().id
        expect(id).not.toBeUndefined()
        expect(id).toEqual(expect.not.stringContaining('='))
      }
    })
  })

  describe('drag and drop', () => {
    const highlightClass = '!bg-role-secondary-container'

    async function dragOntoFolder(
      props: PartialComponentProps<typeof ResourceTable>,
      types = [resourceDragDataType]
    ) {
      const { wrapper } = getMountedWrapper({ props, attachTo: document.body })
      const folderRow = wrapper.find('.oc-tbody-tr-documents')
      await folderRow.trigger('dragenter', { dataTransfer: { types } })
      const isHighlighted = folderRow.classes().includes(highlightClass)
      const dragOver = new Event('dragover', { bubbles: true, cancelable: true }) as DragEvent
      Object.defineProperty(dragOver, 'dataTransfer', { value: { types } })
      folderRow.element.dispatchEvent(dragOver)
      await folderRow.trigger('drop', { dataTransfer: { types } })
      return { wrapper, folderRow, isHighlighted, isAccepted: dragOver.defaultPrevented }
    }

    it('makes rows draggable and drop targets with "dragDrop"', async () => {
      const { wrapper, folderRow, isHighlighted, isAccepted } = await dragOntoFolder({
        dragDrop: true
      })
      expect(folderRow.attributes('draggable')).toBe('true')
      expect(isHighlighted).toBe(true)
      expect(isAccepted).toBe(true)
      expect(wrapper.emitted('fileDropped')).toEqual([['documents']])
      wrapper.unmount()
    })

    it.each([
      { name: 'files of the operating system', types: ['Files'] },
      {
        name: 'folders dragged out of a folder tree',
        types: ['application/x-opencloud-nav-tree-folders']
      },
      { name: 'other drags', types: ['text/plain'] }
    ])('ignores $name', async ({ types }) => {
      const { wrapper, isHighlighted, isAccepted } = await dragOntoFolder({ dragDrop: true }, types)
      expect(isHighlighted).toBe(false)
      expect(isAccepted).toBe(false)
      expect(wrapper.emitted('fileDropped')).toBeUndefined()
      wrapper.unmount()
    })

    it('makes rows draggable but no drop targets with "isDraggable"', async () => {
      const { wrapper, folderRow, isHighlighted, isAccepted } = await dragOntoFolder({
        isDraggable: true
      })
      expect(folderRow.attributes('draggable')).toBe('true')
      expect(isHighlighted).toBe(false)
      expect(isAccepted).toBe(false)
      expect(wrapper.emitted('fileDropped')).toBeUndefined()
      wrapper.unmount()
    })

    it('shows the drag ghost with the name of the dragged resource with "isDraggable"', async () => {
      const { wrapper } = getMountedWrapper({ props: { isDraggable: true } })
      await wrapper
        .find('.oc-tbody-tr-documents')
        .trigger('dragstart', { dataTransfer: { setDragImage: vi.fn(), setData: vi.fn() } })
      await nextTick()
      expect(document.querySelector('#ghost-element').textContent).toContain('Documents')
      wrapper.unmount()
    })

    function dispatchDragStart(el: Element) {
      const event = new Event('dragstart', { bubbles: true, cancelable: true })
      const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn() }
      Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
      el.dispatchEvent(event)
      return { event, dataTransfer }
    }

    it.each([
      { name: 'the row', selector: '.oc-tbody-tr-documents' },
      { name: 'a link in the row', selector: '.oc-tbody-tr-documents .oc-resource-link' }
    ])(
      'cancels a drag from $name and starts no resource drag when dragging is disabled',
      async ({ selector }) => {
        const { wrapper } = getMountedWrapper()
        const { event, dataTransfer } = dispatchDragStart(wrapper.find(selector).element)
        await nextTick()

        expect(event.defaultPrevented).toBe(true)
        expect(dataTransfer.setData).not.toHaveBeenCalled()
        expect(useResourcesStore().setDraggedResources).not.toHaveBeenCalled()
        expect(document.querySelector('#ghost-element')).toBeNull()
        wrapper.unmount()
      }
    )

    // its name still takes the pointer, a drag from it starts at the row
    it('cancels a drag of a disabled file that can be opened while being processed', async () => {
      const { wrapper } = getMountedWrapper({
        addProcessingResources: true,
        canOpenWhileProcessing: true,
        props: { isDraggable: true }
      })
      const { event, dataTransfer } = dispatchDragStart(
        wrapper.find('.oc-tbody-tr-rainforest').element
      )
      await nextTick()

      expect(event.defaultPrevented).toBe(true)
      expect(dataTransfer.setData).not.toHaveBeenCalled()
      expect(wrapper.emitted('update:selectedIds')).toBeUndefined()
      expect(useResourcesStore().setDraggedResources).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('cancels native drags of child elements when dragging is enabled', async () => {
      const { wrapper } = getMountedWrapper({ props: { isDraggable: true } })
      const { event } = dispatchDragStart(
        wrapper.find('.oc-tbody-tr-documents .oc-resource-link').element
      )
      await nextTick()

      expect(event.defaultPrevented).toBe(true)
      expect(useResourcesStore().setDraggedResources).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('makes no child of a draggable row draggable itself, so the row is the drag source', () => {
      const { wrapper } = getMountedWrapper({
        props: { isDraggable: true, arePathsDisplayed: true }
      })
      const children = wrapper.findAll('.oc-tbody-tr :is(a, img, router-link-stub)')
      expect(children.length).toBeGreaterThan(0)
      children.forEach((child) => expect(child.attributes('draggable')).toBe('false'))
      wrapper.unmount()
    })

    it('removes the drag ghost when the drag ends', async () => {
      const { wrapper } = getMountedWrapper({ props: { isDraggable: true } })
      const row = wrapper.find('.oc-tbody-tr-documents')
      await row.trigger('dragstart', { dataTransfer: { setDragImage: vi.fn(), setData: vi.fn() } })
      await nextTick()
      expect(document.querySelector('#ghost-element')).not.toBeNull()

      await row.trigger('dragend')
      expect(document.querySelector('#ghost-element')).toBeNull()
      wrapper.unmount()
    })
  })

  describe('hover effect', () => {
    it('is disabled by default', () => {
      const { wrapper } = getMountedWrapper({ props: { hover: false } })
      expect(wrapper.find('table').attributes('class')).not.toContain('oc-table-hover')
    })

    it('can be enabled', () => {
      const { wrapper } = getMountedWrapper({ props: { hover: true } })
      expect(wrapper.find('table').attributes('class')).toContain('oc-table-hover')
    })
  })

  describe('tags', () => {
    describe('inline', () => {
      it.each([
        { tags: [], tagCount: 0 },
        { tags: ['1'], tagCount: 1 },
        { tags: ['1', '2'], tagCount: 2 },
        { tags: ['1', '2', '3'], tagCount: 2 },
        { tags: ['1', '2', '3', '4'], tagCount: 2 }
      ])('render 2 tags max', (data) => {
        const { tags, tagCount } = data
        const resource = mock<Resource>({ id: '1', tags })
        const { wrapper } = getMountedWrapper({ props: { resources: [resource] } })
        const resourceRow = wrapper.find(`[data-item-id="${resource.id}"]`)
        expect(resourceRow.findAll('.resource-table-tag').length).toBe(tagCount)
      })
      it('renders the first 2 tags in sorted order', () => {
        const resource = mock<Resource>({ id: '1', tags: ['moon', 'Space', 'apple'] })
        const { wrapper } = getMountedWrapper({ props: { resources: [resource] } })
        const resourceRow = wrapper.find(`[data-item-id="${resource.id}"]`)
        expect(resourceRow.findAll('.resource-table-tag').map((t) => t.text())).toEqual([
          'apple',
          'moon'
        ])
      })
      it('colors each tag by its name', () => {
        const resource = mock<Resource>({ id: '1', tags: ['apple', 'moon'] })
        const { wrapper } = getMountedWrapper({ props: { resources: [resource] } })
        const tags = wrapper.findAllComponents(OcTag)
        expect(tags.map((t) => t.props('colorIndex'))).toEqual(
          ['apple', 'moon'].map((tag) => getTagColorIndex(tag))
        )
      })
      it('render router link if user is authenticated', () => {
        const resource = mock<Resource>({ id: '1', tags: ['1'] })
        const { wrapper } = getMountedWrapper({ props: { resources: [resource] } })
        const resourceRow = wrapper.find(`[data-item-id="${resource.id}"]`)
        expect(resourceRow.find('.resource-table-tag-wrapper').element.tagName).toEqual(
          'ROUTER-LINK-STUB'
        )
      })
      it('do not render tags in a guest context', () => {
        const resource = mock<Resource>({ id: '1', tags: ['1'] })
        const { wrapper } = getMountedWrapper({
          props: { resources: [resource] },
          userContextReady: false,
          guestContextReady: true
        })
        const resourceRow = wrapper.find(`[data-item-id="${resource.id}"]`)
        expect(resourceRow.findAll('.resource-table-tag').length).toBe(0)
      })
      it('do not render router link if user is not authenticated', () => {
        const resource = mock<Resource>({ id: '1', tags: ['1'] })
        const { wrapper } = getMountedWrapper({
          props: { resources: [resource] },
          userContextReady: false
        })
        const resourceRow = wrapper.find(`[data-item-id="${resource.id}"]`)
        expect(resourceRow.find('.resource-table-tag-wrapper').element.tagName).toEqual('SPAN')
      })
    })
    describe('"on', () => {
      it.each([
        { tags: [], renderButton: false },
        { tags: ['1'], renderButton: false },
        { tags: ['1', '2'], renderButton: false },
        { tags: ['1', '2', '3'], renderButton: true },
        { tags: ['1', '2', '3', '4'], renderButton: true }
      ])('does only render when the resource has 3 tags or more', (data) => {
        const { tags, renderButton } = data
        const resource = mock<Resource>({ id: '1', tags })
        const { wrapper } = getMountedWrapper({ props: { resources: [resource] } })
        const resourceRow = wrapper.find(`[data-item-id="${resource.id}"]`)
        expect(resourceRow.find('.resource-table-tag-more').exists()).toBe(renderButton)
      })
      it('shows the remaining tags in a popover that the button toggles', async () => {
        const resource = mock<Resource>({ id: '1', tags: ['moon', 'apple', 'space', 'Sun'] })
        const { wrapper } = getMountedWrapper({ props: { resources: [resource] } })
        const resourceRow = wrapper.find(`[data-item-id="${resource.id}"]`)
        const button = resourceRow.find('.resource-table-tag-more')
        const drop = resourceRow.findComponent({ name: 'OcDrop' })

        expect(drop.props('toggle')).toBe(`#${button.attributes('id')}`)
        expect(drop.props('mode')).toBe('click')

        ;(drop.vm as any).show()
        await nextTick()
        expect(drop.findAll('.resource-table-tags-more-tag').map((t) => t.text())).toEqual([
          'space',
          'Sun'
        ])
      })
      it('labels the button with its visible text and the number of hidden tags', () => {
        const resource = mock<Resource>({ id: '1', tags: ['1', '2', '3', '4'] })
        const { wrapper } = getMountedWrapper({ props: { resources: [resource] } })
        const button = wrapper.find(`[data-item-id="${resource.id}"] .resource-table-tag-more`)

        expect(button.text()).toBe('+ 2')
        expect(button.attributes('aria-label')).toBe('+ 2, show 2 more tags')
      })
      it('does not select the row or open the sidebar on click', async () => {
        const resource = mock<Resource>({ id: '1', tags: ['1', '2', '3'] })
        const { wrapper } = getMountedWrapper({ props: { resources: [resource] } })

        await wrapper
          .find(`[data-item-id="${resource.id}"] .resource-table-tag-more`)
          .trigger('click')

        const { openSideBar } = useSideBar()
        expect(openSideBar).not.toHaveBeenCalled()
        expect(wrapper.emitted('update:selectedIds')).toBeUndefined()
      })
    })
  })
  describe('sortable columns', () => {
    const space = {
      id: '1',
      name: 'Space',
      path: '/',
      type: 'space',
      size: 5,
      mdate: getCurrentDate(),
      tags: [],
      disabled: false,
      spaceQuota: { total: 10, used: 5, remaining: 5 },
      getDomSelector: () => extractDomSelector('space'),
      canDownload: () => true,
      canRename: () => false
    } as SpaceResource

    function sortableColumns(wrapper: ReturnType<typeof getMountedWrapper>['wrapper']) {
      return wrapper
        .findAll('.oc-table-header-cell')
        .filter((cell) => cell.find('.oc-button-sort').exists())
        .map((cell) =>
          cell
            .classes()
            .find((c) => c.startsWith('oc-table-header-cell-'))
            .replace('oc-table-header-cell-', '')
        )
    }

    it('makes only the columns of the given sort fields sortable', () => {
      const { wrapper } = getMountedWrapper({ props: { sortFields: sharesSortFields.table } })
      expect(sortableColumns(wrapper)).toEqual(['name', 'sharedBy', 'sharedWith', 'sdate'])
    })
    it('makes no column sortable without sort fields', () => {
      const { wrapper } = getMountedWrapper({ props: { sortFields: [] } })
      expect(sortableColumns(wrapper)).toEqual([])
    })
    it('keeps the file fields if a space comes first', () => {
      const { wrapper } = getMountedWrapper({
        props: { sortFields: filesSortFields.table },
        resources: [space, ...resourcesWithAllFields]
      })
      expect(sortableColumns(wrapper)).toEqual(['name', 'size', 'mdate'])
    })
    it('makes the status sortable if the sort fields contain it', () => {
      const { wrapper } = getMountedWrapper({
        props: { resourceType: 'space', sortFields: [nameSort, disabledSort] },
        resources: [space]
      })
      expect(wrapper.find('.oc-table-header-cell-indicators .oc-button-sort').exists()).toBeTruthy()
    })
    it('does not make the status sortable for files', () => {
      const { wrapper } = getMountedWrapper()
      expect(wrapper.find('.oc-table-header-cell-indicators .oc-button-sort').exists()).toBeFalsy()
    })
  })

  describe('quota fields', () => {
    it('are displayed if the first space comes without the used quota', () => {
      const space = (id: string, spaceQuota: SpaceResource['spaceQuota']) =>
        ({
          id,
          name: id,
          path: '/',
          type: 'space',
          spaceQuota,
          getDomSelector: () => extractDomSelector(id),
          canDownload: () => true,
          canRename: () => false
        }) as SpaceResource
      const { wrapper } = getMountedWrapper({
        props: { resourceType: 'space' },
        resources: [
          // disabled spaces come without the used and remaining quota
          space('disabled', { total: 10 }),
          space('enabled', { total: 10, used: 5, remaining: 5 })
        ]
      })
      for (const field of ['totalQuota', 'usedQuota', 'remainingQuota']) {
        expect(wrapper.find('.oc-table-header-cell-' + field).exists()).toBeTruthy()
      }
    })
  })

  describe('"shared with" field', () => {
    it('only displays authenticated shares', () => {
      const resource = mock<OutgoingShareResource>({ id: '1' })
      resource.sharedWith = [
        {
          id: 'bob',
          displayName: 'Bob',
          shareType: ShareTypes.user.value
        },
        { displayName: 'Link', shareType: ShareTypes.link.value }
      ]

      const { wrapper } = getMountedWrapper({ resources: [resource] })

      expect(wrapper.find('[data-testid="resource-table-shared-with"]').exists()).toBeTruthy()
      expect(wrapper.findAll('[data-testid="resource-table-shared-with"] .oc-avatar').length).toBe(
        1
      )
    })
  })
  describe('rename action', () => {
    it('shows if available', () => {
      const { wrapper } = getMountedWrapper()
      expect(wrapper.find('.resource-table-edit-name').exists()).toBeTruthy()
    })
    it('does not show if "showRenameQuickAction" ist set to false', () => {
      const { wrapper } = getMountedWrapper({ props: { showRenameQuickAction: false } })
      expect(wrapper.find('.resource-table-edit-name').exists()).toBeFalsy()
    })
    it('does not show if not available', () => {
      const { wrapper } = getMountedWrapper({ hasRenameAction: false })
      expect(wrapper.find('.resource-table-edit-name').exists()).toBeFalsy()
    })
    it('is placed next to the name, not after the parent folder line', () => {
      const { wrapper } = getMountedWrapper({
        props: {
          arePathsDisplayed: true,
          space: mock<SpaceResource>({ name: 'Personal', getDriveAliasAndItem: vi.fn() })
        }
      })
      const editButtons = wrapper.findAll('.resource-table-edit-name')
      expect(editButtons.length).toBe(resourcesWithAllFields.length)
      for (const editButton of editButtons) {
        const container = editButton.element.parentElement
        expect(container.querySelector('.oc-resource-name')).not.toBeNull()
        expect(container.querySelector('.parent-folder')).toBeNull()
      }
    })
  })
})

function getMountedWrapper({
  props = {},
  userContextReady = true,
  guestContextReady = false,
  addProcessingResources = false,
  canBeOpenedWithSecureView = true,
  canOpenWhileProcessing = false,
  hasRenameAction = true,
  resources = resourcesWithAllFields,
  deleteQueue = ['in-delete-queue=='],
  selectedIds = [],
  attachTo = undefined
}: {
  props?: PartialComponentProps<typeof ResourceTable>
  userContextReady?: boolean
  guestContextReady?: boolean
  addProcessingResources?: boolean
  canBeOpenedWithSecureView?: boolean
  canOpenWhileProcessing?: boolean
  hasRenameAction?: boolean
  resources?: Resource[]
  deleteQueue?: string[]
  selectedIds?: string[]
  attachTo?: HTMLElement
} = {}) {
  const capabilities = {
    files: { tags: true }
  } satisfies Partial<CapabilityStore['capabilities']>

  vi.mocked(useCanBeOpenedWithSecureView).mockReturnValue({
    canBeOpenedWithSecureView: () => canBeOpenedWithSecureView
  })

  vi.mocked(useExtensionRegistry).mockReturnValue({
    requestExtensions: vi.fn(() => [])
  } as any)

  const renameAction = mock<FileAction>({
    name: 'rename',
    isVisible: () => true,
    handler: vi.fn(),
    label: () => 'Rename',
    icon: 'edit-2',
    class: 'oc-files-actions-rename-trigger'
  })
  vi.mocked(useFileActions).mockReturnValue(
    mock<ReturnType<typeof useFileActions>>({
      getDefaultAction: vi.fn().mockReturnValue({ handler: vi.fn() }),
      canOpenWhileProcessing: vi.fn().mockReturnValue(canOpenWhileProcessing),
      getExtensionActions: vi.fn((extensionPoint) =>
        hasRenameAction && extensionPoint === 'global.files.resource-table-actions'
          ? [renameAction]
          : []
      )
    })
  )

  return {
    wrapper: mount(ResourceTable, {
      attachTo,
      props: {
        resources: [
          ...resources,
          ...(addProcessingResources ? processingResourcesWithAllFields : [])
        ],
        selection: [],
        sortFields: filesSortFields.table,
        hover: false,
        lazy: false,
        space: mock<SpaceResource>({
          getDriveAliasAndItem: vi.fn()
        }),
        ...props
      },
      global: {
        renderStubDefaultSlot: true,
        plugins: [
          ...defaultPlugins({
            piniaOptions: {
              authState: { userContextReady, guestContextReady },
              capabilityState: { capabilities },
              resourcesStore: { deleteQueue, selectedIds }
            }
          })
        ],
        stubs: {
          OcButton: false,
          'router-link': true
        },
        mocks: {
          $route: router.currentRoute,
          $router: router
        },
        provide: {
          $router: router,
          $route: router.currentRoute
        }
      }
    })
  }
}
