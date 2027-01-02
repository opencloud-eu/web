<template>
  <oc-table
    v-bind="$attrs"
    id="files-space-table"
    :class="[
      {
        'files-table': resourceType === 'file',
        'files-table-squashed': resourceType === 'file' && isSideBarOpen,

        'spaces-table': resourceType === 'space',
        'spaces-table-squashed': resourceType === 'space' && isSideBarOpen
      }
    ]"
    :data="resources"
    :fields="fields"
    :is-highlighted="isRowSelected"
    :disabled="disabledResources"
    :sticky="isSticky"
    :header-position="headerPosition"
    :drag-drop="dragDrop"
    :is-draggable="isDraggable"
    :is-drop-accepted="isResourceDrag"
    :hover="hover"
    :item-dom-selector="resourceDomSelector"
    :sort-by="sortBy"
    :sort-dir="sortDir"
    :lazy="lazy"
    :scroll-container="scrollContainer"
    padding-x="medium"
    @highlight="fileContainerClicked({ resource: $event[0], event: $event[1] })"
    @contextmenu-clicked="
      (el, event, item) => showContextMenuOnRightClick(event, item, contextMenuDrops[item.id])
    "
    @item-dropped="fileDropped($event[0], $event[1])"
    @item-dragged="dragStart($event[0], $event[1])"
    @drop-row-styling="setDropStyling"
    @sort="$emit('sort', $event)"
    @item-visible="$emit('itemVisible', $event)"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template v-if="!isLocationPicker && !isFilePicker" #selectHeader>
      <resource-table-select-all
        :resources="resources"
        :disabled-resources="disabledResources"
        @update:selected-ids="$emit('update:selectedIds', $event)"
      />
    </template>
    <template v-if="!isLocationPicker && !isFilePicker" #select="{ item, highlighted }">
      <div class="flex justify-center items-center">
        <oc-spinner
          v-if="isResourceInDeleteQueue(item.id)"
          class="inline-flex ms-1"
          size="medium"
          :aria-label="$gettext('File is being processed')"
        />

        <oc-checkbox
          v-else
          :id="`resource-table-select-${resourceDomSelector(item)}`"
          :label="getResourceCheckboxLabel(item)"
          :label-hidden="true"
          size="large"
          :disabled="isResourceDisabled(item)"
          :model-value="highlighted"
          :data-test-selection-resource-name="item.name"
          :data-test-selection-resource-path="item.path"
          @click.stop="fileCheckboxClicked({ resource: item, event: $event })"
        />
      </div>
    </template>
    <template #name="{ item }">
      <div
        class="resource-table-resource-wrapper flex items-center"
        :class="[
          {
            'resource-table-resource-wrapper-limit-max-width': getResourceTableActions(item).length
          }
        ]"
      >
        <slot name="image" :resource="item" />
        <resource-list-item
          :key="`${item.path}-${resourceDomSelector(item)}`"
          class="min-w-0"
          :resource="item"
          :path-prefix="getPathPrefix(item)"
          :is-path-displayed="arePathsDisplayed"
          :parent-folder-name="getParentFolderName(item)"
          :is-icon-displayed="!$slots['image']"
          :is-extension-displayed="areFileExtensionsShown"
          :is-resource-clickable="isResourceClickable(item, areResourcesClickable)"
          :link="getResourceLink(item)"
          :parent-folder-link="getParentFolderLink(item)"
          :term="term"
          :parent-folder-link-icon-additional-attributes="
            getParentFolderLinkIconAdditionalAttributes(item)
          "
          :class="{ 'opacity-60': isResourceCut(item) }"
          @click.stop="fileNameClicked({ resource: item, event: $event })"
        >
          <!-- next to the name line, so it doesn't drift to the end of a wider path line -->
          <template v-if="getResourceTableActions(item).length" #nameAppend>
            <oc-button
              v-for="action in getResourceTableActions(item)"
              :key="`resource-table-action-${item.id}-${action.name}`"
              v-oc-tooltip="getResourceTableLabel(action, item)"
              class="resource-table-edit-name inline-flex shrink-0 raw-hover-surface p-1 -my-1 ms-1"
              appearance="raw"
              :aria-label="getResourceTableLabel(action, item)"
              @click.stop="
                (e: MouseEvent) => {
                  if (interceptModifierClick(e, item)) {
                    return
                  }
                  action.handler({
                    space: getMatchingSpace(item),
                    resources: [item]
                  })
                }
              "
            >
              <oc-icon
                :icon="getResourceTableActionIcon(action, item)"
                fill-type="line"
                size-class="size-4"
                color="var(--oc-role-on-surface)"
              />
            </oc-button>
          </template>
        </resource-list-item>
      </div>
      <!-- aligned with the name, next to the icon -->
      <div v-if="$slots.additionalResourceContent" :class="{ 'ps-8': !$slots['image'] }">
        <slot name="additionalResourceContent" :resource="item" />
      </div>
    </template>
    <template #syncEnabled="{ item }">
      <slot name="syncEnabled" :resource="item" />
    </template>
    <template #size="{ item }">
      <resource-size :size="item.size || Number.NaN" />
    </template>
    <template #tags="{ item }">
      <oc-tag
        v-for="tag in getDisplayedTags(item)"
        :key="tag"
        v-oc-tooltip="getTagToolTip(tag)"
        :type="userContextReady ? 'router-link' : 'span'"
        v-bind="getTagComponentAttrs(tag)"
        draggable="false"
        class="resource-table-tag-wrapper resource-table-tag ms-1 max-w-20"
        :rounded="true"
        :color-index="getTagColorIndex(tag)"
        size="small"
      >
        <oc-icon name="price-tag-3" size-class="size-4" />
        <span class="truncate">{{ tag }}</span>
      </oc-tag>
      <template v-if="item.tags.length > visibleTagCount">
        <oc-tag
          :id="`resource-table-tags-more-${resourceDomSelector(item)}`"
          type="button"
          size="small"
          class="resource-table-tag-more align-text-bottom cursor-pointer"
          :aria-label="getMoreTagsLabel(item)"
          @click.stop
        >
          + {{ item.tags.length - visibleTagCount }}
        </oc-tag>
        <oc-drop
          :toggle="`#resource-table-tags-more-${resourceDomSelector(item)}`"
          :title="$gettext('Tags')"
          :is-menu="false"
          close-on-click
          mode="click"
          padding-size="small"
          class="resource-table-tags-more-drop w-auto max-w-xs"
          @click.stop
        >
          <div class="flex flex-col items-start gap-1">
            <oc-tag
              v-for="tag in getHiddenTags(item)"
              :key="tag"
              v-oc-tooltip="getTagToolTip(tag)"
              :type="userContextReady ? 'router-link' : 'span'"
              v-bind="getTagComponentAttrs(tag)"
              draggable="false"
              class="resource-table-tags-more-tag max-w-full"
              :rounded="true"
              :color-index="getTagColorIndex(tag)"
              size="small"
            >
              <oc-icon name="price-tag-3" size-class="size-4" />
              <span class="truncate">{{ tag }}</span>
            </oc-tag>
          </div>
        </oc-drop>
      </template>
    </template>
    <template #manager="{ item }">
      <slot name="manager" :resource="item" />
    </template>
    <template #members="{ item }">
      <slot name="members" :resource="item" />
    </template>
    <template #totalQuota="{ item }">
      <slot name="totalQuota" :resource="item" />
    </template>
    <template #usedQuota="{ item }">
      <slot name="usedQuota" :resource="item" />
    </template>
    <template #remainingQuota="{ item }">
      <slot name="remainingQuota" :resource="item" />
    </template>
    <template #mdate="{ item }">
      <span
        v-oc-tooltip="formatDate(item.mdate)"
        tabindex="0"
        v-text="formatDateRelative(item.mdate)"
      />
    </template>
    <template #indicators="{ item }">
      <slot name="indicators" :resource="item">
        <resource-status-indicators
          :space="space"
          :resource="item"
          :disable-handler="isResourceDisabled(item)"
        />
      </slot>
    </template>
    <template #sdate="{ item }">
      <span
        v-oc-tooltip="formatDate(item.sdate)"
        tabindex="0"
        v-text="formatDateRelative(item.sdate)"
      />
    </template>
    <template #ddate="{ item }">
      <p
        v-oc-tooltip="formatDate(item.ddate)"
        tabindex="0"
        class="m-0"
        v-text="formatDateRelative(item.ddate)"
      />
    </template>
    <template #sharedBy="{ item }">
      <oc-avatars
        class="flex items-center justify-end flex-row flex-nowrap"
        :is-tooltip-displayed="true"
        :items="getSharedByAvatarItems(item)"
        :accessible-description="getSharedByAvatarDescription(item)"
        hover-effect
      >
        <template #userAvatars="{ avatars, width: avatarWidth }">
          <user-avatar
            v-for="avatar in avatars"
            :key="avatar.userId"
            :user-id="avatar.userId"
            :user-name="avatar.displayName"
            :width="avatarWidth"
          />
        </template>
      </oc-avatars>
    </template>
    <template #sharedWith="{ item }">
      <oc-avatars
        class="flex items-center justify-end flex-row flex-nowrap"
        data-testid="resource-table-shared-with"
        :items="getSharedWithAvatarItems(item)"
        :stacked="true"
        :max-displayed="3"
        :is-tooltip-displayed="true"
        :accessible-description="getSharedWithAvatarDescription(item)"
        hover-effect
      >
        <template #userAvatars="{ avatars, width: avatarWidth }">
          <user-avatar
            v-for="avatar in avatars"
            :key="avatar.userId"
            :user-id="avatar.userId"
            :user-name="avatar.displayName"
            :width="avatarWidth"
          />
        </template>
      </oc-avatars>
    </template>
    <template #actions="{ item }">
      <div
        v-if="shouldShowContextDrop(item)"
        class="flex items-center justify-end flex-row flex-nowrap"
      >
        <slot name="quickActions" :resource="item" />
        <context-menu-quick-action
          :ref="
            (el) =>
              (contextMenuDrops[item.id] = (
                el as ComponentPublicInstance<typeof ContextMenuQuickAction>
              )?.drop)
          "
          :title="item.name"
          :item="item"
          :resource-dom-selector="resourceDomSelector"
          class="resource-table-btn-action-dropdown"
          @quick-action-clicked="showContextMenuOnBtnClick($event, item, contextMenuDrops[item.id])"
        >
          <template #contextMenu>
            <slot name="contextMenu" :resource="item" />
          </template>
        </context-menu-quick-action>
      </div>
    </template>
    <template v-if="$slots.footer" #footer>
      <slot name="footer" />
    </template>
  </oc-table>
  <Teleport v-if="dragItem" to="body">
    <resource-ghost-element ref="ghostElement" :preview-items="[dragItem, ...dragSelection]" />
  </Teleport>
</template>

<script setup lang="ts">
import { ComponentPublicInstance, computed, ref, unref } from 'vue'
import { useWindowSize } from '@vueuse/core'
import {
  extractDomSelector,
  IncomingShareResource,
  isShareResource,
  Resource,
  ShareTypes,
  SpaceResource,
  TrashResource
} from '@opencloud-eu/web-client'

import {
  Action,
  useAuthStore,
  useCapabilityStore,
  useEmbedMode,
  useFilesViewScrollContainer,
  useFileActions,
  useFolderLink,
  useGetMatchingSpace,
  useIsTopBarSticky,
  useResourceEtagChange,
  useResourcesStore,
  useResourceViewHelpers,
  useRouter,
  useSideBar,
  SortField,
  isResourceDrag
} from '../../composables'
import ResourceListItem from './ResourceListItem.vue'
import ResourceGhostElement from './ResourceGhostElement.vue'
import ResourceSize from './ResourceSize.vue'
import ResourceTableSelectAll from './ResourceTableSelectAll.vue'
import {
  formatDateFromJSDate,
  formatRelativeDateFromJSDate,
  sortTags,
  withSortableColumns
} from '../../helpers'
import ContextMenuQuickAction from '../ContextActions/ContextMenuQuickAction.vue'
import { useInterceptModifierClick } from '../../composables/keyboardActions'
import { FileActionOptions } from '../../composables/actions'
import { createLocationCommon } from '../../router'
import get from 'lodash-es/get'
import { storeToRefs } from 'pinia'
import { OcButton, OcDrop, OcSpinner, OcTable } from '@opencloud-eu/design-system/components'
import { FieldType, getTagColorIndex, SortDir } from '@opencloud-eu/design-system/helpers'
import ResourceStatusIndicators from './ResourceStatusIndicators.vue'
import { useGettext } from 'vue3-gettext'
import { UserAvatar } from '../Avatars'

const TAGS_MINIMUM_SCREEN_WIDTH = 850

const {
  resources,
  sortFields,
  resourceDomSelector = (resource: Resource) => extractDomSelector(resource.id),
  arePathsDisplayed = false,
  hasActions = true,
  showRenameQuickAction = true,
  areResourcesClickable = true,
  headerPosition = 0,
  isSelectable = true,
  dragDrop = false,
  isDraggable = false,
  hover = true,
  sortBy = undefined,
  fieldsDisplayed = undefined,
  sortDir = undefined,
  space = undefined,
  resourceType = 'file',
  lazy = true,
  term = ''
} = defineProps<{
  resources: Resource[]
  /**
   * The fields the resources can be sorted by. Only the columns of these fields are sortable.
   */
  sortFields: SortField[]
  resourceDomSelector?: (resource: Resource) => string
  arePathsDisplayed?: boolean
  hasActions?: boolean
  showRenameQuickAction?: boolean
  areResourcesClickable?: boolean
  headerPosition?: number
  isSelectable?: boolean
  dragDrop?: boolean
  /**
   * Makes the resources draggable without making them drop targets. `dragDrop` enables both.
   */
  isDraggable?: boolean
  hover?: boolean
  sortBy?: string
  fieldsDisplayed?: string[]
  sortDir?: SortDir
  space?: SpaceResource
  resourceType?: 'file' | 'space'
  lazy?: boolean
  /**
   * The filter term whose occurrences get highlighted in the resource names.
   */
  term?: string
}>()

const emit = defineEmits<{
  (e: 'fileClick', options: FileActionOptions): void
  (e: 'sort', options: { sortBy: string; sortDir: SortDir }): void
  (e: 'fileDropped', id: string): void
  (e: 'update:selectedIds', selectedIds: string[]): void
  (e: 'update:modelValue', value: Resource[]): void
  (e: 'itemVisible', resource: Resource): void
}>()

defineSlots<{
  image?: (props: { resource: Resource }) => unknown
  additionalResourceContent?: (props: { resource: Resource }) => unknown
  syncEnabled?: (props: { resource: Resource }) => unknown
  manager?: (props: { resource: Resource }) => unknown
  members?: (props: { resource: Resource }) => unknown
  totalQuota?: (props: { resource: Resource }) => unknown
  usedQuota?: (props: { resource: Resource }) => unknown
  remainingQuota?: (props: { resource: Resource }) => unknown
  quickActions?: (props: { resource: Resource }) => unknown
  contextMenu?: (props: { resource: Resource }) => unknown
  indicators?: (props: { resource: Resource }) => unknown
  footer?: () => unknown
}>()

// load the preview of a changed resource again
useResourceEtagChange(
  () => resources,
  (resource) => emit('itemVisible', resource)
)

const router = useRouter()
const { getExtensionActions } = useFileActions()
const capabilityStore = useCapabilityStore()
const { getMatchingSpace } = useGetMatchingSpace()
const { interceptModifierClick } = useInterceptModifierClick()
const {
  getParentFolderLink,
  getParentFolderLinkIconAdditionalAttributes,
  getParentFolderName,
  getPathPrefix
} = useFolderLink({ space: ref(space) })
const { isSticky } = useIsTopBarSticky()
const { $gettext, $ngettext, current: currentLanguage } = useGettext()
const { isLocationPicker, isFilePicker } = useEmbedMode()
const {
  disabledResources,
  fileContainerClicked,
  fileNameClicked,
  fileCheckboxClicked,
  isResourceDisabled,
  isResourceInDeleteQueue,
  isResourceClickable,
  isResourceCut,
  getResourceLink,
  dragItem,
  dragSelection,
  dragStart,
  fileDropped,
  setDropStyling,
  shouldShowContextDrop,
  showContextMenuOnRightClick,
  showContextMenuOnBtnClick,
  getResourceCheckboxLabel
} = useResourceViewHelpers({
  space: computed(() => space),
  resources: computed(() => resources),
  emit,
  isDragEnabled: computed(() => dragDrop || isDraggable),
  isDropEnabled: computed(() => dragDrop)
})

const sidebarStore = useSideBar()
const { isSideBarOpen } = storeToRefs(sidebarStore)

const authStore = useAuthStore()
const { userContextReady } = storeToRefs(authStore)

const resourcesStore = useResourcesStore()
const { areFileExtensionsShown } = storeToRefs(resourcesStore)

const scrollContainer = useFilesViewScrollContainer()

// Stable resolvers passed to OcTable. Reading the store happens inside each row's
// render (not here), so a selection change re-renders only the affected rows -
// not ResourceTable or OcTable.
const isRowSelected = (item: Resource) => resourcesStore.selectedIdsSet.has(item.id)

const { width } = useWindowSize()
const hasTags = computed(
  () =>
    capabilityStore.filesTags &&
    !authStore.isGuestContext &&
    width.value >= TAGS_MINIMUM_SCREEN_WIDTH
)

const resourceTableActions = computed(() =>
  getExtensionActions('global.files.resource-table-actions')
)

const contextMenuDrops = ref<Record<string, ComponentPublicInstance<typeof OcDrop>>>({})

const getTagToolTip = (tag: string) => $gettext(`Search for tag %{tag}`, { tag })

const visibleTagCount = 2

function getDisplayedTags(resource: Resource) {
  return sortTags(resource.tags, currentLanguage).slice(0, visibleTagCount)
}

function getHiddenTags(resource: Resource) {
  return sortTags(resource.tags, currentLanguage).slice(visibleTagCount)
}

function getMoreTagsLabel(resource: Resource) {
  const count = resource.tags.length - visibleTagCount
  // starts with the visible text, so voice control users can say what they see
  return $ngettext(
    '+ %{count}, show %{count} more tag',
    '+ %{count}, show %{count} more tags',
    count,
    {
      count: count.toString()
    }
  )
}

const fields = computed(() => {
  if (resources.length === 0) {
    return []
  }
  const fields: FieldType[] = []
  if (isSelectable) {
    fields.push({
      name: 'select',
      title: '',
      type: 'slot',
      headerType: 'slot',
      width: 'shrink'
    })
  }

  fields.push(
    ...withSortableColumns(
      (
        [
          {
            name: 'name',
            title: $gettext('Name'),
            type: 'slot',
            width: 'expand',
            wrap: 'truncate'
          },

          {
            name: 'manager',
            prop: 'members',
            title: $gettext('Manager'),
            type: 'slot'
          },
          {
            name: 'members',
            title: $gettext('Members'),
            prop: 'members',
            type: 'slot'
          },
          {
            name: 'totalQuota',
            prop: 'spaceQuota.total',
            title: $gettext('Total quota'),
            type: 'slot'
          },
          {
            name: 'usedQuota',
            prop: 'spaceQuota.used',
            title: $gettext('Used quota'),
            type: 'slot'
          },
          {
            name: 'remainingQuota',
            prop: 'spaceQuota.remaining',
            title: $gettext('Remaining quota'),
            type: 'slot'
          },
          {
            name: 'indicators',
            title: $gettext('Status'),
            type: 'slot',
            alignH: 'right',
            wrap: 'nowrap',
            width: 'shrink'
          },
          {
            name: 'size',
            title: $gettext('Size'),
            type: 'slot',
            alignH: 'right',
            wrap: 'nowrap',
            width: 'shrink'
          },
          {
            name: 'syncEnabled',
            title: $gettext('Info'),
            type: 'slot',
            alignH: 'right',
            wrap: 'nowrap',
            width: 'shrink'
          },
          {
            name: 'tags',
            title: $gettext('Tags'),
            type: 'slot',
            alignH: 'right',
            wrap: 'nowrap',
            width: 'shrink'
          },
          {
            name: 'sharedBy',
            title: $gettext('Shared by'),
            type: 'slot',
            alignH: 'right',
            wrap: 'nowrap',
            width: 'shrink'
          },
          {
            name: 'sharedWith',
            title: $gettext('Shared with'),
            type: 'slot',
            alignH: 'right',
            wrap: 'nowrap',
            width: 'shrink'
          },
          {
            name: 'mdate',
            title: $gettext('Modified'),
            type: 'slot',
            alignH: 'right',
            wrap: 'nowrap',
            width: 'shrink',
            accessibleLabelCallback: (item) =>
              formatDateRelative((item as Resource).mdate) +
              ' (' +
              formatDate((item as Resource).mdate) +
              ')'
          },
          {
            name: 'sdate',
            title: $gettext('Shared on'),
            type: 'slot',
            alignH: 'right',
            wrap: 'nowrap',
            width: 'shrink',
            accessibleLabelCallback: (item) =>
              formatDateRelative((item as IncomingShareResource).sdate) +
              ' (' +
              formatDate((item as IncomingShareResource).sdate) +
              ')'
          },
          {
            name: 'ddate',
            title: $gettext('Deleted'),
            type: 'slot',
            alignH: 'right',
            wrap: 'nowrap',
            width: 'shrink',
            accessibleLabelCallback: (item) =>
              formatDateRelative((item as TrashResource).ddate) +
              ' (' +
              formatDate((item as TrashResource).ddate) +
              ')'
          }
        ] as FieldType[]
      ).filter((field) => {
        if (field.name === 'tags' && !unref(hasTags)) {
          return false
        }

        if (field.name === 'indicators') {
          return true
        }

        // resources of the same type can still differ, e.g. disabled spaces come without the used quota
        const hasField = resources.some((resource) => {
          if (field.prop) {
            return get(resource, field.prop) !== undefined
          }
          return Object.hasOwn(resource, field.name)
        })
        if (!fieldsDisplayed) {
          return hasField
        }

        return hasField && fieldsDisplayed.includes(field.name)
      }),
      sortFields
    )
  )
  if (hasActions) {
    fields.push({
      name: 'actions',
      title: $gettext('Actions'),
      type: 'slot',
      alignH: 'right',
      wrap: 'nowrap',
      width: 'shrink'
    })
  }

  return fields
})

const getTagLink = (tag: string) => {
  const currentTerm = unref(router.currentRoute).query?.term
  return createLocationCommon('files-common-search', {
    query: { provider: 'files.sdk', q_tags: tag, ...(currentTerm && { term: currentTerm }) }
  })
}
const getTagComponentAttrs = (tag: string) => {
  if (!unref(userContextReady)) {
    return {}
  }

  return {
    to: getTagLink(tag)
  }
}
const getResourceTableActions = (item: Resource): Action<FileActionOptions>[] => {
  if (!showRenameQuickAction) {
    return []
  }

  return unref(resourceTableActions).filter((action) =>
    action.isVisible({
      space: getMatchingSpace(item),
      resources: [item]
    })
  )
}

const getResourceTableActionIcon = (action: Action<FileActionOptions>, item: Resource) => {
  return typeof action.icon === 'function'
    ? action.icon({
        space: getMatchingSpace(item),
        resources: [item]
      })
    : action.icon || 'edit-2'
}

const getResourceTableLabel = (action: Action<FileActionOptions>, item: Resource) => {
  if (!action?.label) {
    return ''
  }
  return action.label({
    space: getMatchingSpace(item),
    resources: [item]
  })
}

const formatDate = (date: string) => {
  return formatDateFromJSDate(new Date(date), currentLanguage)
}
const formatDateRelative = (date: string) => {
  return formatRelativeDateFromJSDate(new Date(date), currentLanguage)
}

const getSharedWithAvatarDescription = (resource: Resource) => {
  if (!isShareResource(resource)) {
    return
  }
  const resourceType = resource.type === 'folder' ? $gettext('folder') : $gettext('file')

  const shareCount = resource.sharedWith.filter(({ shareType }) =>
    ShareTypes.authenticated.includes(ShareTypes.getByValue(shareType))
  ).length

  if (!shareCount) {
    return ''
  }

  return $ngettext(
    'This %{ resourceType } is shared via %{ shareCount } invite',
    'This %{ resourceType } is shared via %{ shareCount } invites',
    shareCount,
    {
      resourceType,
      shareCount: shareCount.toString()
    }
  )
}
const getSharedByAvatarDescription = (resource: Resource) => {
  if (!isShareResource(resource)) {
    return ''
  }

  const resourceType = resource.type === 'folder' ? $gettext('folder') : $gettext('file')
  return $gettext('This %{ resourceType } is shared by %{ user }', {
    resourceType,
    user: resource.sharedBy.map(({ displayName }) => displayName).join(', ')
  })
}
const getSharedByAvatarItems = (resource: Resource) => {
  if (!isShareResource(resource)) {
    return []
  }

  return resource.sharedBy.map((s) => ({
    displayName: s.displayName,
    name: s.displayName,
    avatarType: ShareTypes.user.key,
    username: s.id,
    userId: s.id
  }))
}
const getSharedWithAvatarItems = (resource: Resource) => {
  if (!isShareResource(resource)) {
    return []
  }

  return resource.sharedWith
    .filter(({ shareType }) => ShareTypes.authenticated.includes(ShareTypes.getByValue(shareType)))
    .map((s) => ({
      displayName: s.displayName,
      name: s.displayName,
      avatarType: ShareTypes.getByValue(s.shareType).key,
      username: s.id,
      userId: s.id
    }))
}
</script>
<style>
@reference '@opencloud-eu/design-system/tailwind';

@layer utilities {
  /* ---------------- SPACES TABLE ---------------- */
  /* Mdate, Manager, RemainingQuota, Members, Status: visible from lg */
  .spaces-table .oc-table-header-cell-mdate,
  .spaces-table .oc-table-data-cell-mdate {
    @apply hidden md:table-cell;
  }

  /* Manager, RemainingQuota, Members, Status: visible from lg */
  .spaces-table .oc-table-header-cell-manager,
  .spaces-table .oc-table-data-cell-manager,
  .spaces-table .oc-table-header-cell-remainingQuota,
  .spaces-table .oc-table-data-cell-remainingQuota,
  .spaces-table .oc-table-header-cell-members,
  .spaces-table .oc-table-data-cell-members,
  .spaces-table .oc-table-header-cell-status,
  .spaces-table .oc-table-data-cell-status {
    @apply hidden lg:table-cell;
  }

  /* TotalQuota, UsedQuota: visible from xl */
  .spaces-table .oc-table-header-cell-totalQuota,
  .spaces-table .oc-table-data-cell-totalQuota,
  .spaces-table .oc-table-header-cell-usedQuota,
  .spaces-table .oc-table-data-cell-usedQuota {
    @apply hidden xl:table-cell;
  }

  /* Squashed variant */
  .spaces-table-squashed .oc-table-header-cell-status,
  .spaces-table-squashed .oc-table-data-cell-status,
  .spaces-table-squashed .oc-table-header-cell-manager,
  .spaces-table-squashed .oc-table-data-cell-manager,
  .spaces-table-squashed .oc-table-header-cell-totalQuota,
  .spaces-table-squashed .oc-table-data-cell-totalQuota,
  .spaces-table-squashed .oc-table-header-cell-usedQuota,
  .spaces-table-squashed .oc-table-data-cell-usedQuota,
  .spaces-table-squashed .oc-table-header-cell-members,
  .spaces-table-squashed .oc-table-data-cell-members {
    @apply hidden lg:table-cell;
  }

  .spaces-table-squashed .oc-table-header-cell-mdate,
  .spaces-table-squashed .oc-table-data-cell-mdate,
  .spaces-table-squashed .oc-table-header-cell-remainingQuota,
  .spaces-table-squashed .oc-table-data-cell-remainingQuota {
    @apply hidden xl:table-cell;
  }

  /* ---------------- FILES TABLE ---------------- */
  /* Size, SharedWith, SharedBy, Status: visible from sm */
  .files-table .oc-table-header-cell-size,
  .files-table .oc-table-data-cell-size,
  .files-table .oc-table-header-cell-sharedWith,
  .files-table .oc-table-data-cell-sharedWith,
  .files-table .oc-table-header-cell-sharedBy,
  .files-table .oc-table-data-cell-sharedBy,
  .files-table .oc-table-header-cell-status,
  .files-table .oc-table-data-cell-status {
    @apply hidden sm:table-cell;
  }

  /* Mdate, Sdate, Ddate: visible from md */
  .files-table .oc-table-header-cell-mdate,
  .files-table .oc-table-data-cell-mdate,
  .files-table .oc-table-header-cell-sdate,
  .files-table .oc-table-data-cell-sdate,
  .files-table .oc-table-header-cell-ddate,
  .files-table .oc-table-data-cell-ddate {
    @apply hidden md:table-cell;
  }

  /* Tags, Indicators: visible from lg */
  .files-table .oc-table-header-cell-tags,
  .files-table .oc-table-data-cell-tags,
  .files-table .oc-table-header-cell-indicators,
  .files-table .oc-table-data-cell-indicators {
    @apply hidden lg:table-cell;
  }

  /* SharedBy: visible from xl */
  .files-table .oc-table-header-cell-sharedBy,
  .files-table .oc-table-data-cell-sharedBy,
  .files-table .oc-table-header-cell-tags,
  .files-table .oc-table-data-cell-tags,
  .files-table .oc-table-header-cell-indicators,
  .files-table .oc-table-data-cell-indicators {
    @apply hidden lg:table-cell;
  }

  /* Squashed variant */
  .files-table-squashed .oc-table-header-cell-size,
  .files-table-squashed .oc-table-data-cell-size,
  .files-table-squashed .oc-table-header-cell-sharedWith,
  .files-table-squashed .oc-table-data-cell-sharedWith,
  .files-table-squashed .oc-table-header-cell-sharedBy,
  .files-table-squashed .oc-table-data-cell-sharedBy,
  .files-table-squashed .oc-table-header-cell-status,
  .files-table-squashed .oc-table-data-cell-status {
    @apply hidden md:table-cell;
  }

  .files-table-squashed .oc-table-header-cell-mdate,
  .files-table-squashed .oc-table-data-cell-mdate,
  .files-table-squashed .oc-table-header-cell-sdate,
  .files-table-squashed .oc-table-data-cell-sdate,
  .files-table-squashed .oc-table-header-cell-ddate,
  .files-table-squashed .oc-table-data-cell-ddate {
    @apply hidden lg:table-cell;
  }

  .files-table-squashed .oc-table-header-cell-sharedBy,
  .files-table-squashed .oc-table-data-cell-sharedBy,
  .files-table-squashed .oc-table-header-cell-tags,
  .files-table-squashed .oc-table-data-cell-tags,
  .files-table-squashed .oc-table-header-cell-indicators,
  .files-table-squashed .oc-table-data-cell-indicators {
    @apply hidden xl:table-cell;
  }

  /* ---------------- SHARED WITH ME VIEW ---------------- */
  /* Show SharedBy, SyncEnabled from sm */
  #files-shared-with-me-view .files-table .oc-table-header-cell-sharedBy,
  #files-shared-with-me-view .files-table .oc-table-data-cell-sharedBy,
  #files-shared-with-me-view .files-table .oc-table-header-cell-syncEnabled,
  #files-shared-with-me-view .files-table .oc-table-data-cell-syncEnabled {
    @apply sm:table-cell;
  }

  /* Hide SharedWith, SyncEnabled below xl */
  #files-shared-with-me-view .files-table .oc-table-header-cell-sharedWith,
  #files-shared-with-me-view .files-table .oc-table-data-cell-sharedWith,
  #files-shared-with-me-view .files-table .oc-table-header-cell-syncEnabled,
  #files-shared-with-me-view .files-table .oc-table-data-cell-syncEnabled {
    @apply hidden lg:table-cell;
  }

  .resource-table-resource-wrapper-limit-max-width {
    max-width: calc(100% - 4 * var(--spacing));
  }
}
</style>
