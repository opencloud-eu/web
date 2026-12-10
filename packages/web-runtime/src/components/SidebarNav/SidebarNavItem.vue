<template>
  <li class="oc-sidebar-nav-item pb-1 px-2" :aria-current="active ? 'page' : null">
    <div
      ref="navItem"
      v-oc-tooltip="dropHint"
      class="oc-sidebar-nav-item-row relative"
      v-on="dropListeners"
      @dragenter="dragOverExpandListeners.dragenter"
      @dragover="dragOverExpandListeners.dragover"
      @dragleave="dragOverExpandListeners.dragleave"
    >
      <oc-button
        :type="handler ? 'button' : 'router-link'"
        :appearance="active ? 'filled' : 'raw-inverse'"
        color-role="surface"
        :justify-content="'space-between'"
        :class="[
          'oc-sidebar-nav-item-link',
          'relative',
          'w-full',
          'whitespace-nowrap',
          'px-2',
          'py-3',
          'opacity-100',
          'select-none',
          'rounded-xl',
          { 'pe-11': isExpandable },
          { 'active overflow-hidden outline': active },
          { '!bg-role-secondary-container': isDropTargetActive },
          {
            'hover:bg-role-surface-container-highest focus:bg-role-surface-container-highest':
              !active
          }
        ]"
        :data-nav-name="navName"
        :aria-label="
          collapsed ? $gettext('Navigate to %{ pageName } page', { pageName: name }) : undefined
        "
        v-bind="attrs"
      >
        <span class="flex min-w-0">
          <oc-icon :icon="iconInFillType" class="shrink-0" />
          <span
            class="ms-4 font-bold truncate"
            :class="{ 'text-invisible opacity-0': collapsed }"
            :title="collapsed ? undefined : name"
            v-text="name"
          />
        </span>
      </oc-button>
      <oc-button
        v-if="isExpandable"
        appearance="raw"
        no-hover
        class="oc-sidebar-nav-item-toggle absolute end-2 top-1/2 -translate-y-1/2 size-8 rounded-lg text-role-on-surface-variant"
        :aria-expanded="expanded"
        :aria-controls="expanded ? contentId : undefined"
        :aria-label="$gettext('Show contents of %{ name }', { name })"
        @click="expanded = !expanded"
      >
        <oc-icon
          name="arrow-right-s"
          fill-type="line"
          size-class="size-5"
          class="motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-in-out"
          :class="expanded ? 'rotate-90' : 'rtl:-scale-x-100'"
        />
      </oc-button>
    </div>
    <div
      v-if="isExpandable && expanded"
      :id="contentId"
      class="oc-sidebar-nav-item-content pt-1 pb-2.5"
    >
      <component :is="expandableContent" />
    </div>
    <oc-hidden-announcer v-if="drop" :announcement="dropHint" />
  </li>
</template>
<script setup lang="ts">
import { FillType, Icon, isImageIcon, toNamedIcon } from '@opencloud-eu/design-system/helpers'
import { useDragDropTarget, useDragOverExpand } from '@opencloud-eu/design-system/composables'
import { AppNavigationItemDrop, useRouter } from '@opencloud-eu/web-pkg'
import { useSidebarNavStore } from '../../composables/sidebarNav'
import { type Component, computed, unref, useId, useTemplateRef } from 'vue'
import { RouteLocationRaw } from 'vue-router'

const {
  navItemId,
  name,
  icon,
  active = false,
  target = undefined,
  fillType = 'fill',
  collapsed = false,
  handler = undefined,
  drop = undefined,
  expandableContent = undefined
} = defineProps<{
  /** identifies the item, its expanded state is kept by it for the session */
  navItemId: string
  name: string
  icon: Icon
  active?: boolean
  target?: RouteLocationRaw
  fillType?: FillType
  collapsed?: boolean
  handler?: () => void
  drop?: AppNavigationItemDrop
  expandableContent?: Component
}>()

const router = useRouter()

const iconInFillType = computed((): Icon => {
  if (isImageIcon(icon)) {
    return icon
  }
  return { ...toNamedIcon(icon), fillType }
})

const attrs = computed(() => {
  return {
    ...(handler && { onClick: handler }),
    ...(target && { to: target })
  }
})

const isExpandable = computed(() => !!expandableContent && !collapsed)
// starts collapsed on every page load and keeps its state when the nav gets rendered again. it
// expands by the user, by a drag resting on the item or by a drop onto it.
const sidebarNavStore = useSidebarNavStore()
const expanded = computed({
  get: () => sidebarNavStore.expandedItemIds.has(navItemId),
  set: (value) => sidebarNavStore.setItemExpanded(navItemId, value)
})
const contentId = useId()

function expand() {
  expanded.value = true
}

// the row is the drop target, the expandable content below it has drop targets of its own. a drop
// can expand the content, e.g. to show a folder that got moved into it.
const navItem = useTemplateRef<HTMLElement>('navItem')
const { isDropTargetActive, dropHint, dropListeners } = useDragDropTarget({
  drop: () => drop,
  element: navItem,
  context: () => ({ expand: unref(isExpandable) ? expand : undefined })
})

const { dragOverExpandListeners } = useDragOverExpand({
  isAllowed: (event) => {
    if (!unref(isExpandable) || !drop) {
      return false
    }
    return drop.expandsOnDragOver ? drop.expandsOnDragOver(event) : drop.isAllowed(event)
  },
  isExpanded: expanded,
  expand
})

const navName = computed(() => {
  if (target) {
    return router?.resolve(target, unref(router.currentRoute))?.name || 'route.name'
  }
  return name
})
</script>

<style>
@reference '@opencloud-eu/design-system/tailwind';

@layer components {
  .oc-sidebar-nav-item-link:is(.active) {
    outline-color: var(--oc-role-surface-container-highest);
  }
  .oc-sidebar-nav-item-link:not(.active) {
    color: var(--oc-role-on-surface-variant);
  }
}
</style>
