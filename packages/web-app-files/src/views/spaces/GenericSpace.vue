<template>
  <div class="flex w-full">
    <drop-zone />
    <whitespace-context-menu :space="space" />
    <files-view-wrapper>
      <app-bar
        :breadcrumbs="breadcrumbs"
        :breadcrumbs-context-actions-items="[currentFolder]"
        :has-bulk-actions="displayFullAppBar"
        :show-actions-on-selection="displayFullAppBar"
        :has-view-options="displayFullAppBar"
        :space="space"
        :view-modes="viewModes"
        @item-dropped="fileDropped"
      >
        <template v-if="displayFullAppBar && (!folderNotFound || areResourcesLoading)" #actions>
          <quick-create-bar :space="space" />
        </template>
      </app-bar>
      <app-loading-spinner v-if="areResourcesLoading" />
      <template v-else>
        <not-found-message
          v-if="folderNotFound"
          :space="space"
          :class="{ 'h-[40vh]': isSpaceFrontpage }"
        />
        <template v-else>
          <custom-component-target :extension-point="genericSpaceHeaderExtensionPoint" />
          <no-content-message
            v-if="isCurrentFolderEmpty"
            id="files-space-empty"
            :class="{ 'h-[40vh]': isSpaceFrontpage }"
            img-src="images/illustrations/folder.svg"
          >
            <template #message>
              <span v-text="$gettext('No files found')" />
            </template>
            <template #callToAction>
              <span v-if="canUpload" class="file-empty-upload-hint" v-text="uploadHint" />
            </template>
          </no-content-message>
          <template v-else>
            <list-header
              v-if="readmeFile && !isSpaceFrontpage"
              :space="space"
              :readme-file="readmeFile"
              class="mx-4 my-2"
            />
            <resource-details
              v-if="displayResourceAsSingleResource"
              :single-resource="paginatedResources[0]"
              :space="space"
            />
            <component
              :is="folderView.component"
              v-else
              :resources="paginatedResources"
              :view-mode="viewMode"
              :space="space"
              :drag-drop="true"
              :sort-by="sortBy"
              :sort-dir="sortDir"
              :header-position="fileListHeaderY /* table */"
              :sort-fields="sortFields"
              :view-size="viewSize /* tiles */"
              v-bind="folderView.componentAttrs?.()"
              @file-dropped="fileDropped"
              @file-click="triggerDefaultAction"
              @item-visible="loadPreview({ space, resource: $event })"
              @item-hidden="dropPreview($event)"
              @sort="handleSort"
              @update:selected-ids="selectedResourcesIds = $event"
            >
              <template #contextMenu="{ resource }">
                <context-actions
                  v-if="isResourceInSelection(resource)"
                  :action-options="{ space, resources: selectedResources }"
                />
              </template>

              <template #footer>
                <more-items-spacer
                  v-if="isInfiniteScrollEnabled"
                  :all-loaded="allLoaded"
                  :recheck-key="paginatedResources.length"
                  @load-more="loadMore"
                />
                <pagination v-else :pages="paginationPages" :current-page="paginationPage" />
                <list-info v-if="paginatedResources.length > 0" class="w-full my-2" />
              </template>
              <template #quickActions="{ resource }">
                <quick-actions
                  :class="resource.preview"
                  class="hidden sm:block"
                  :space="space"
                  :item="resource"
                />
              </template>
            </component>
          </template>
        </template>
      </template>
    </files-view-wrapper>
    <file-side-bar :space="space" />
  </div>
</template>

<script setup lang="ts">
import { omit, last } from 'lodash-es'
import { computed, onBeforeUnmount, onMounted, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { Resource, basename } from '@opencloud-eu/web-client'
import {
  isPersonalSpaceResource,
  isProjectSpaceResource,
  isPublicSpaceResource,
  isShareSpaceResource,
  SpaceResource
} from '@opencloud-eu/web-client'

import {
  ResourceTransfer,
  TransferType,
  canBeMoved,
  getVaultClaim,
  useExtensionRegistry,
  useFileActions,
  useLoadPreview,
  useMessages,
  usePasteWorker,
  useResourcesStore,
  useRouter,
  useUserStore,
  useAuthStore,
  AppBar,
  AppLoadingSpinner,
  ContextActions,
  CustomComponentTarget,
  FileSideBar,
  MoreItemsSpacer,
  NoContentMessage,
  Pagination,
  createFileRouteOptions,
  createLocationGuest,
  createLocationPublic,
  createLocationSpaces,
  useBreadcrumbsFromPath,
  useClientService,
  useDocumentTitle,
  useKeyboardActions,
  useRoute,
  FolderLoaderOptions,
  useClipboardStore,
  useService,
  UppyService,
  filesSortFields
} from '@opencloud-eu/web-pkg'
import FilesViewWrapper from '../../components/FilesViewWrapper.vue'
import DropZone from '../../components/DropZone.vue'
import ListInfo from '../../components/FilesList/ListInfo.vue'
import NotFoundMessage from '../../components/FilesList/NotFoundMessage.vue'
import QuickActions from '../../components/FilesList/QuickActions.vue'
import ResourceDetails from '../../components/FilesList/ResourceDetails.vue'
import WhitespaceContextMenu from '../../components/Spaces/WhitespaceContextMenu.vue'
import QuickCreateBar from '../../components/AppBar/QuickCreate/QuickCreateBar.vue'
import { eventBus } from '@opencloud-eu/web-pkg'
import { useFileUpload, useResourcesViewDefaults } from '../../composables'
import { useMoveResultMessage } from '../../composables/actions/useMoveResultMessage'
import { BreadcrumbItem } from '@opencloud-eu/design-system/helpers'
import {
  useKeyboardFileMouseActions,
  useKeyboardFileNavigation,
  useKeyboardFileSpaceActions
} from '../../composables/keyboardActions'
import { storeToRefs } from 'pinia'
import {
  folderViewsFolderExtensionPoint,
  genericSpaceHeaderExtensionPoint
} from '../../extensionPoints'
import ListHeader from '../../components/FilesList/ListHeader.vue'
import { useEventListener } from '@vueuse/core'
import { useIsMobile } from '@opencloud-eu/design-system/composables'
import { RouteLocationRaw } from 'vue-router'

const props = defineProps<{
  space?: SpaceResource
  item?: string
  itemId?: string
}>()

const router = useRouter()
const userStore = useUserStore()
const authStore = useAuthStore()
const { $gettext, $ngettext } = useGettext()
const { isTablet } = useIsMobile()
const { showMessage, showErrorMessage } = useMessages()
const extensionRegistry = useExtensionRegistry()
const clientService = useClientService()
const { startWorker } = usePasteWorker()
const { createUndoOperationId, showMoveResultMessage } = useMoveResultMessage()
const { breadcrumbsFromPath, concatBreadcrumbs } = useBreadcrumbsFromPath()
const { triggerDefaultAction } = useFileActions()
const clipboardStore = useClipboardStore()
const uppyService = useService<UppyService>('$uppyService')

const space = computed(() => props.space)

useFileUpload(space)

const resourcesStore = useResourcesStore()
const { removeResources, resetSelection } = resourcesStore
const { currentFolder, totalResourcesCount, ancestorMetaData } = storeToRefs(resourcesStore)

let loadResourcesEventToken: string

const canUpload = computed(() => {
  return unref(currentFolder)?.canUpload({ user: userStore.user })
})

const folderNotFound = computed(() => unref(currentFolder) === null)
const isCurrentFolderEmpty = computed(() => unref(paginatedResources).length < 1)

const titleSegments = computed(() => {
  // a missing folder or a removed share must not be titled like an existing folder
  if (unref(folderNotFound) && !unref(areResourcesLoading)) {
    return [$gettext('Resource not found')]
  }
  const spaceResource = unref(space)
  let title = spaceResource.name
  if (isPublicSpaceResource(spaceResource)) {
    title =
      spaceResource.publicLinkType === 'ocm' ? $gettext('OCM share') : $gettext('Public files')
  }

  const segments = [title]
  if (props.item !== '/') {
    segments.unshift(basename(props.item))
  }

  return segments
})

const route = useRoute()

const breadcrumbs = computed(() => {
  const vaultRoot = getVaultClaim(extensionRegistry, unref(space), props.item || '/')?.vaultRoot
  const vaultIcon = {
    icon: 'shield-keyhole',
    iconAccessibleLabel: $gettext('Encrypted vault')
  }

  const rootBreadcrumbItems: BreadcrumbItem[] = []
  if (isProjectSpaceResource(unref(space))) {
    rootBreadcrumbItems.push({
      id: crypto.randomUUID(),
      text: $gettext('Spaces'),
      to: createLocationSpaces('files-spaces-projects'),
      isStaticNav: true
    })
  } else if (isShareSpaceResource(unref(space)) && authStore.isGuestContext) {
    rootBreadcrumbItems.push({
      id: crypto.randomUUID(),
      text: $gettext('Shares'),
      to: createLocationGuest('files-guest-shares'),
      isStaticNav: true
    })
  } else if (isShareSpaceResource(unref(space))) {
    rootBreadcrumbItems.push(
      {
        id: crypto.randomUUID(),
        text: $gettext('Shares'),
        to: { path: '/files/shares' },
        isStaticNav: true
      },
      {
        id: crypto.randomUUID(),
        text: $gettext('Shared with me'),
        to: { path: '/files/shares/with-me' },
        isStaticNav: true
      }
    )
  }

  let spaceBreadcrumbItem: BreadcrumbItem
  const { params, query: routeQuery } = createFileRouteOptions(unref(space), {
    fileId: unref(space).fileId
  })
  const query = omit({ ...unref(route).query, ...routeQuery }, 'page')
  if (isPersonalSpaceResource(unref(space))) {
    spaceBreadcrumbItem = {
      id: crypto.randomUUID(),
      text: unref(space).name,
      ...(unref(space).isOwner(userStore.user) && {
        to: createLocationSpaces('files-spaces-generic', {
          params,
          query
        })
      })
    }
  } else if (isShareSpaceResource(unref(space))) {
    spaceBreadcrumbItem = {
      id: crypto.randomUUID(),
      allowContextActions: true,
      text: unref(space).name,
      to: authStore.isGuestContext
        ? createLocationGuest('files-guest-link', { params, query: omit(query, 'fileId') })
        : createLocationSpaces('files-spaces-generic', { params, query: omit(query, 'fileId') })
    }
  } else if (isPublicSpaceResource(unref(space))) {
    spaceBreadcrumbItem = {
      id: crypto.randomUUID(),
      text: $gettext('Public link'),
      to: createLocationPublic('files-public-link', {
        params,
        query
      }),
      isStaticNav: true
    }
  } else {
    spaceBreadcrumbItem = {
      id: crypto.randomUUID(),
      allowContextActions: !unref(isSpaceFrontpage),
      text: unref(space).name,
      to: createLocationSpaces('files-spaces-generic', {
        params,
        query
      })
    }
  }

  if (vaultRoot === '/') {
    spaceBreadcrumbItem = {
      ...spaceBreadcrumbItem,
      ...vaultIcon
    }
  }

  const resourcePathSegments = (props.item || '').split('/').filter(Boolean)
  const pathBreadcrumbItems = breadcrumbsFromPath({
    route: unref(route),
    resourcePath: props.item,
    ...ancestorMetaData
  }).map((item, index) => {
    const path = `/${resourcePathSegments.slice(0, index + 1).join('/')}`
    if (path !== vaultRoot) {
      return item
    }
    return {
      ...item,
      ...vaultIcon
    }
  })

  return concatBreadcrumbs(...rootBreadcrumbItems, spaceBreadcrumbItem, ...pathBreadcrumbItems)
})

const focusAndAnnounceBreadcrumb = (sameRoute: boolean) => {
  const breadcrumbEl = document.getElementById('files-breadcrumb')
  if (!breadcrumbEl) {
    return
  }
  const activeBreadcrumb = last(breadcrumbEl.children[0].children)
  const activeBreadcrumbItem = activeBreadcrumb.getElementsByTagName('button')[0]
  if (!activeBreadcrumbItem) {
    return
  }

  const totalFilesCount = unref(totalResourcesCount)
  const itemCount = totalFilesCount.files + totalFilesCount.folders

  const announcement = $ngettext(
    'This folder contains %{ amount } item.',
    'This folder contains %{ amount } items.',
    itemCount,
    { amount: itemCount.toString() }
  )

  let translatedHint = itemCount > 0 ? announcement : $gettext('This folder has no content.')
  if (unref(folderNotFound)) {
    translatedHint = $gettext('Resource not found')
  }

  document.querySelectorAll('.oc-breadcrumb-sr').forEach((el) => el.remove())

  const invisibleHint = document.createElement('p')
  invisibleHint.className = 'sr-only oc-breadcrumb-sr'
  invisibleHint.textContent = translatedHint

  activeBreadcrumb.append(invisibleHint)
  if (sameRoute) {
    // don't scroll back up to the breadcrumb when the list scrolls to a resource from the route
    activeBreadcrumbItem.focus({ preventScroll: !!unref(route).query?.scrollTo })
  }
}

const {
  paginationPage,
  paginationPages,
  areResourcesLoading,
  folderView,
  fileListHeaderY,
  selectedResourcesIds,
  sortBy,
  sortDir,
  sortFields,
  viewSize,
  handleSort,
  sortedResources,
  paginatedResources,
  isInfiniteScrollEnabled,
  allLoaded,
  loadMore,
  viewMode,
  viewModes,
  loadResourcesTask,
  selectedResources,
  refreshFileListHeaderPosition,
  isResourceInSelection,
  scrollToResourceFromRoute
} = useResourcesViewDefaults<Resource, any, any[]>({
  folderViewExtensionPoint: folderViewsFolderExtensionPoint,
  // the view is reused when navigating to another folder, so reset the rendering
  infiniteScrollResetKey: computed(() => unref(currentFolder)?.id),
  sortFields: filesSortFields
})
useDocumentTitle({ titleSegments })

const { loadPreview, dropPreview } = useLoadPreview(viewMode)

const keyActions = useKeyboardActions()
useKeyboardFileNavigation(keyActions, paginatedResources, viewMode)
useKeyboardFileMouseActions(keyActions, viewMode)
useKeyboardFileSpaceActions(keyActions, space)

const performLoaderTask = async (sameRoute: boolean, path?: string, fileId?: string) => {
  if (loadResourcesTask.isRunning) {
    loadResourcesTask.cancelAll()
  }

  const options: FolderLoaderOptions = { loadShares: !isPublicSpaceResource(unref(space)) }

  try {
    await loadResourcesTask.perform(
      unref(space),
      path || props.item,
      fileId || props.itemId,
      options
    )
  } catch (e) {
    console.error(e)
  }

  // no current folder means nothing was loaded (e.g. an error or a redirect to the parent folder)
  if (unref(currentFolder) && !unref(displayResourceAsSingleResource)) {
    // when a single resource is shown (e.g. a public link to a file), the file list table
    // - and therefore the row to scroll to - is not rendered, so there is nothing to scroll to
    scrollToResourceFromRoute([unref(currentFolder), ...unref(sortedResources)], 'files-app-bar')
  }

  refreshFileListHeaderPosition()
  focusAndAnnounceBreadcrumb(sameRoute)
}

const readmeFile = computed(() => {
  return resourcesStore.resources.find((item) =>
    ['readme.md', '.readme.md'].includes(item.name.toLowerCase())
  )
})

onMounted(() => {
  performLoaderTask(false)
  loadResourcesEventToken = eventBus.subscribe(
    'app.files.list.load',
    (path?: string, fileId?: string) => {
      performLoaderTask(true, path, fileId)
    }
  )
})

onBeforeUnmount(() => {
  eventBus.unsubscribe('app.files.list.load', loadResourcesEventToken)
  resourcesStore.setCurrentFolder(null)
})

const fileDropped = async (fileTarget: string | RouteLocationRaw) => {
  const selected = [...unref(selectedResources)]
  // the view update after the move changes the store resources, undo needs them as they are now
  const originalResources = selected.map((resource) => ({ ...resource }))
  let targetFolder: Resource = null
  if (typeof fileTarget === 'string') {
    targetFolder = unref(paginatedResources).find((e) => e.id === fileTarget)
    const isTargetSelected = selected.some((e) => e.id === fileTarget)
    if (isTargetSelected) {
      return
    }
  } else if (fileTarget instanceof Object) {
    const spaceRootLocation = { params: { driveAliasAndItem: unref(space).driveAlias } }
    const spaceRootRoutePath = router.resolve(
      authStore.isGuestContext
        ? createLocationGuest('files-guest-link', spaceRootLocation)
        : createLocationSpaces('files-spaces-generic', spaceRootLocation)
    ).path

    const splitIndex = fileTarget.path.indexOf(spaceRootRoutePath) + spaceRootRoutePath.length
    const path = decodeURIComponent(fileTarget.path.slice(splitIndex, fileTarget.path.length))

    try {
      targetFolder = await clientService.webdav.getFileInfo(unref(space), { path })
    } catch (e) {
      console.error(e)
      return
    }
  }

  if (targetFolder?.type !== 'folder') {
    return
  }

  // ResourceTransfer is vault-unaware (cleartext listing + path join), so a
  // drag-move into or out of a vault would read/write at the wrong, cleartext
  // paths. Block it whenever a vault is involved on either side. getVaultClaim
  // is a cheap, path-based check that also covers a target fetched via
  // getFileInfo (which doesn't carry the isInVault flag).
  if (
    selected.some((r) => r.isInVault) ||
    getVaultClaim(extensionRegistry, unref(space), targetFolder.path)
  ) {
    showMessage({
      title: $gettext('Moving items into or out of a vault by drag and drop is not supported')
    })
    return
  }

  const canMoveSelection = selected.every((r) => canBeMoved(r, unref(currentFolder)?.path))
  if (!canMoveSelection || !targetFolder.canUpload({ user: userStore.user })) {
    showErrorMessage({
      title: $ngettext(
        'You have no permission to move this item here.',
        'You have no permission to move these items here.',
        selected.length
      )
    })
    return
  }

  const resourceTransfer = new ResourceTransfer(
    unref(space),
    selected,
    unref(space),
    targetFolder,
    currentFolder,
    clientService,
    $gettext,
    $ngettext
  )

  const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)
  if (!transferData.length) {
    return
  }

  const operationId = createUndoOperationId()
  startWorker(transferData, ({ successful, failed }) => {
    showMoveResultMessage({
      resourceTransfer,
      transferData,
      operationId,
      sourceSpace: unref(space),
      targetFolder,
      originalResources,
      successful,
      failed
    })
    removeResources(successful)
    resetSelection()
  })
}

// below the tablet breakpoint the "New" button is replaced by the floating "+" button
const uploadHint = computed(() => {
  if (unref(isTablet)) {
    return $gettext('Use the "+" button to add files')
  }
  return $gettext('Drag files and folders here or use the "New" button to add files')
})

const displayResourceAsSingleResource = computed(() => {
  if (unref(paginatedResources).length !== 1) {
    return false
  }

  if (unref(paginatedResources)[0].isFolder) {
    return false
  }

  if (isPublicSpaceResource(unref(space)) && !unref(currentFolder)?.fileId) {
    return true
  }

  // single file share
  return isShareSpaceResource(unref(space)) && unref(currentFolder)?.isFolder === false
})

const displayFullAppBar = computed(() => {
  return !unref(displayResourceAsSingleResource)
})

const isSpaceFrontpage = computed(() => {
  return isProjectSpaceResource(unref(space)) && props.item === '/'
})

watch(
  () => [props.item, props.space?.id],
  () => {
    performLoaderTask(true)
  }
)

useEventListener(document, 'paste', (event: ClipboardEvent) => {
  // Ignore file in clipboard if there are already files from OpenCloud in the clipboard
  if (clipboardStore.resources.length || !unref(canUpload)) {
    return
  }
  // Browsers only allow single files to be pasted for security reasons
  const items = event.clipboardData.items
  const fileItem = [...items].find((i) => i.kind === 'file')
  if (!fileItem) {
    return
  }
  const file = fileItem.getAsFile()
  uppyService.addFiles([file])
  event.preventDefault()
})
</script>
