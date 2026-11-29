import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { Key, useKeyboardActions } from '@opencloud-eu/web-pkg'
import {
  defaultComponentMocks,
  defaultPlugins,
  getComposableWrapper,
  mount
} from '@opencloud-eu/web-test-helpers'
import { flushPromises, RouterLinkStub, VueWrapper } from '@vue/test-utils'
import { mock } from 'vitest-mock-extended'
import { RouteLocationNormalizedLoaded } from 'vue-router'
import { defineComponent, h } from 'vue'
import PersonalNavTree from '../../../../src/components/SidebarNavTree/PersonalNavTree.vue'
import { useSidebarNavTreeStore } from '../../../../src/composables/piniaStores'
import { getNavTreeNodeKey } from '../../../../src/helpers/sidebarNavTree'

const personalSpace = {
  id: 'space-1',
  driveType: 'personal',
  driveAlias: 'personal/admin',
  isOwner: () => true,
  getDriveAliasAndItem: ({ path }: Resource) => `personal/admin${path === '/' ? '' : path}`
} as unknown as SpaceResource

function folder(path: string) {
  return {
    id: `space-1!${path}`,
    storageId: 'space-1',
    name: path.split('/').pop(),
    path,
    isFolder: true,
    type: 'folder',
    canUpload: () => true
  } as unknown as Resource
}

const listing: Record<string, Resource[]> = {
  '/': [folder('/a'), folder('/b'), folder('/c')],
  '/a': [folder('/a/a1'), folder('/a/a2')],
  '/a/a2': [folder('/a/a2/a2x')],
  '/b': []
}

function items(wrapper: VueWrapper) {
  return wrapper.findAll<HTMLElement>('[role="treeitem"]')
}

function item(wrapper: VueWrapper, name: string) {
  return items(wrapper).find((i) => i.text() === name)
}

function tabStops(wrapper: VueWrapper) {
  return items(wrapper)
    .filter((i) => i.element.tabIndex === 0)
    .map((i) => i.text())
}

async function press(wrapper: VueWrapper, name: string, key: string) {
  const target = item(wrapper, name)
  target.element.focus()
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  target.element.dispatchEvent(event)
  await flushPromises()
  return event
}

function focused() {
  return document.activeElement?.textContent.trim()
}

describe('useNavTreeKeyboard', () => {
  let wrapper: VueWrapper

  afterEach(() => {
    wrapper?.unmount()
  })

  it('renders a labelled tree', async () => {
    wrapper = await getWrapper()
    const tree = wrapper.find('[role="tree"]')
    expect(tree.attributes('aria-label')).toBe('Personal folders')
    expect(items(wrapper).map((i) => i.text())).toEqual(['a', 'b', 'c'])
  })

  describe('roving tabindex', () => {
    it('makes the first item the only tab stop without a selection', async () => {
      wrapper = await getWrapper()
      expect(tabStops(wrapper)).toEqual(['a'])
    })
    it('makes the current location the tab stop', async () => {
      wrapper = await getWrapper({ driveAliasAndItem: 'personal/admin/a/a2' })
      expect(tabStops(wrapper)).toEqual(['a2'])
    })
    it('makes the current location the tab stop again when its branch got shown again', async () => {
      wrapper = await getWrapper({ driveAliasAndItem: 'personal/admin/a/a2' })
      expect(tabStops(wrapper)).toEqual(['a2'])
      const toggleOfA = () => wrapper.findAll('.oc-nav-tree-node-toggle')[0]

      await toggleOfA().trigger('click')
      await flushPromises()
      expect(tabStops(wrapper)).toEqual(['a'])

      await toggleOfA().trigger('click')
      await flushPromises()
      expect(tabStops(wrapper)).toEqual(['a2'])
    })
    it('makes the item focused last the tab stop', async () => {
      wrapper = await getWrapper()
      await press(wrapper, 'a', 'ArrowDown')
      expect(tabStops(wrapper)).toEqual(['b'])
    })
  })

  it.each([
    { key: 'ArrowDown', from: 'a', to: 'b' },
    { key: 'ArrowUp', from: 'c', to: 'b' },
    { key: 'Home', from: 'c', to: 'a' },
    { key: 'End', from: 'a', to: 'c' }
  ])('moves the focus from $from to $to on $key', async ({ key, from, to }) => {
    wrapper = await getWrapper()
    const event = await press(wrapper, from, key)
    expect(focused()).toBe(to)
    expect(event.defaultPrevented).toBe(true)
  })
  it('keeps the focus on the last item on ArrowDown', async () => {
    wrapper = await getWrapper()
    await press(wrapper, 'c', 'ArrowDown')
    expect(focused()).toBe('c')
  })

  describe('ArrowRight', () => {
    it('expands a collapsed item and loads its subfolders', async () => {
      wrapper = await getWrapper()
      const listFiles = vi.mocked(wrapper.vm.$clientService.webdav.listFiles)
      await press(wrapper, 'a', 'ArrowRight')

      expect(item(wrapper, 'a').attributes('aria-expanded')).toBe('true')
      expect(listFiles).toHaveBeenCalledWith(personalSpace, { path: '/a' }, expect.anything())
      expect(items(wrapper).map((i) => i.text())).toEqual(['a', 'a1', 'a2', 'b', 'c'])
      expect(focused()).toBe('a')
    })
    it('reloads the remembered expanded subfolders of the item', async () => {
      wrapper = await getWrapper()
      const listFiles = vi.mocked(wrapper.vm.$clientService.webdav.listFiles)
      await press(wrapper, 'a', 'ArrowRight')
      await press(wrapper, 'a2', 'ArrowRight')
      await press(wrapper, 'a', 'ArrowLeft')
      listFiles.mockClear()

      await press(wrapper, 'a', 'ArrowRight')

      expect(items(wrapper).map((i) => i.text())).toEqual(['a', 'a1', 'a2', 'a2x', 'b', 'c'])
      expect(listFiles.mock.calls.map(([, { path }]) => path).sort()).toEqual(['/a', '/a/a2'])
    })
    it('moves the focus to the first child of an expanded item', async () => {
      wrapper = await getWrapper()
      await press(wrapper, 'a', 'ArrowRight')
      await press(wrapper, 'a', 'ArrowRight')
      expect(focused()).toBe('a1')
    })
    it('makes a folder without subfolders an end node, keeping the focus on it', async () => {
      wrapper = await getWrapper()
      await press(wrapper, 'b', 'ArrowRight')
      expect(item(wrapper, 'b').attributes('aria-expanded')).toBeUndefined()
      await press(wrapper, 'b', 'ArrowRight')
      expect(focused()).toBe('b')
    })
  })

  describe('ArrowLeft', () => {
    it('collapses an expanded item', async () => {
      wrapper = await getWrapper()
      await press(wrapper, 'a', 'ArrowRight')
      await press(wrapper, 'a', 'ArrowLeft')
      expect(item(wrapper, 'a').attributes('aria-expanded')).toBe('false')
      expect(focused()).toBe('a')
    })
    it('moves the focus to the parent of a collapsed item', async () => {
      wrapper = await getWrapper()
      await press(wrapper, 'a', 'ArrowRight')
      await press(wrapper, 'a2', 'ArrowLeft')
      expect(focused()).toBe('a')
    })
  })

  it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'])(
    'leaves keys with %s to the browser, e.g. Alt+ArrowLeft to navigate back',
    async (modifier) => {
      wrapper = await getWrapper()
      const target = item(wrapper, 'b')
      target.element.focus()
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        [modifier]: true,
        bubbles: true,
        cancelable: true
      })
      target.element.dispatchEvent(event)
      await flushPromises()

      expect(event.defaultPrevented).toBe(false)
      expect(focused()).toBe('b')
    }
  )
  it('makes the current location the tab stop again after the focus left the tree', async () => {
    wrapper = await getWrapper({ driveAliasAndItem: 'personal/admin/c' })
    await press(wrapper, 'c', 'ArrowUp')
    expect(tabStops(wrapper)).toEqual(['b'])

    const outside = document.createElement('button')
    document.body.appendChild(outside)
    outside.focus()
    await flushPromises()

    expect(tabStops(wrapper)).toEqual(['c'])
    outside.remove()
  })
  it('keeps the keys of the files view out of the tree', async () => {
    const selectionCallback = vi.fn()
    const keyboardActions = getComposableWrapper(() => {
      useKeyboardActions().bindKeyAction({ primary: Key.ArrowDown }, selectionCallback)
    })
    wrapper = await getWrapper()

    await press(wrapper, 'a', 'ArrowDown')

    expect(focused()).toBe('b')
    expect(selectionCallback).not.toHaveBeenCalled()
    keyboardActions.unmount()
  })
  it('moves the focus to the closest ancestor left when an ancestor of its parent collapses', async () => {
    wrapper = await getWrapper()
    await press(wrapper, 'a', 'ArrowRight')
    await press(wrapper, 'a2', 'ArrowRight')
    item(wrapper, 'a2x').element.focus()

    await wrapper.findAll('.oc-nav-tree-node-toggle')[0].trigger('click')
    await flushPromises()

    expect(focused()).toBe('a')
  })
  it('moves the focus to the next item left when a top level item got removed', async () => {
    wrapper = await getWrapper()
    item(wrapper, 'b').element.focus()

    useSidebarNavTreeStore().removeFolder('space-1', '/b')
    await flushPromises()

    expect(focused()).toBe('c')
  })
  it.each([
    { name: 'scrolls to where the focus moves for the keyboard', isKeyboardFocus: true },
    {
      name: 'leaves the tree where it is for the mouse, e.g. when a folder got dragged away',
      isKeyboardFocus: false
    }
  ])('$name', async ({ isKeyboardFocus }) => {
    wrapper = await getWrapper()
    const removed = item(wrapper, 'b').element as HTMLElement
    removed.focus()
    vi.spyOn(removed, 'matches').mockImplementation((selector) => {
      return selector === ':focus-visible' ? isKeyboardFocus : false
    })
    const focus = vi.spyOn(item(wrapper, 'c').element as HTMLElement, 'focus')

    useSidebarNavTreeStore().removeFolder('space-1', '/b')
    await flushPromises()

    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: !isKeyboardFocus })
  })
  it('moves the focus to the control of the tree when no item is left', async () => {
    wrapper = await getWrapper({ withControl: true })
    item(wrapper, 'b').element.focus()

    useSidebarNavTreeStore().setFolders(getNavTreeNodeKey('space-1', '/'), [])
    await flushPromises()

    expect(document.activeElement.className).toBe('tree-control')
  })
  it('leaves Enter to the link', async () => {
    wrapper = await getWrapper()
    const event = await press(wrapper, 'a', 'Enter')
    expect(event.defaultPrevented).toBe(false)
  })
  it('moves the focus to the parent when it gets collapsed with the mouse', async () => {
    wrapper = await getWrapper()
    await press(wrapper, 'a', 'ArrowRight')
    item(wrapper, 'a1').element.focus()

    await wrapper.find('.oc-nav-tree-node-toggle').trigger('click')
    await flushPromises()

    expect(focused()).toBe('a')
  })
})

async function getWrapper({ driveAliasAndItem = 'personal/admin', withControl = false } = {}) {
  const mocks = defaultComponentMocks({
    currentRoute: {
      name: 'files-spaces-generic',
      params: { driveAliasAndItem }
    } as unknown as RouteLocationNormalizedLoaded
  })
  mocks.$clientService.webdav.listFiles.mockImplementation((_space, { path }) => {
    return Promise.resolve({ resource: mock<Resource>(), children: listing[path] || [] })
  })

  // like in a nav item, whose toggle controls the content with the tree
  const InNavItem = defineComponent({
    render: () => [
      h('button', { class: 'tree-control', 'aria-controls': 'tree-content' }),
      h('div', { id: 'tree-content' }, [h(PersonalNavTree)])
    ]
  })
  const wrapper = mount(withControl ? InNavItem : PersonalNavTree, {
    attachTo: document.body,
    global: {
      plugins: [
        ...defaultPlugins({
          piniaOptions: {
            stubActions: false,
            spacesState: { spaces: [personalSpace], currentSpace: personalSpace },
            resourcesStore: { resources: [] }
          }
        })
      ],
      mocks,
      provide: mocks,
      stubs: { RouterLink: RouterLinkStub }
    }
  })
  await flushPromises()
  return wrapper
}
