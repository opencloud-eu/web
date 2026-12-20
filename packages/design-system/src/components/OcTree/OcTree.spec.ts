import {
  defaultPlugins,
  findAllGenericComponents,
  findGenericComponent,
  mount
} from '@opencloud-eu/web-test-helpers'
import { flushPromises } from '@vue/test-utils'
import { type ComponentPublicInstance, computed, defineComponent, inject, ref, unref } from 'vue'
import OcTree from './OcTree.vue'
import type { TreeItemPropsGetter } from '../../helpers'
import type { TreeNodeId, TreeNodeKey } from '../../helpers'
import OcTreeItem from './OcTreeItem.vue'

function getWrapper(attrs = {}) {
  return mount(OcTree, {
    attrs,
    slots: { default: '<li class="item" />' },
    global: { plugins: defaultPlugins() }
  })
}

describe('OcTree', () => {
  it('renders its items in a tree', () => {
    const wrapper = getWrapper()
    expect(wrapper.find('.oc-tree').element.tagName).toBe('UL')
    expect(wrapper.find('.oc-tree').attributes('role')).toBe('tree')
    expect(wrapper.find('.item').exists()).toBe(true)
  })
  it('keeps the key bindings of the app out of the tree', () => {
    const wrapper = getWrapper()
    expect(wrapper.find('.oc-tree').attributes('data-custom-key-bindings-disabled')).toBe('true')
  })
  it('passes attributes on to the tree', () => {
    const wrapper = getWrapper({ id: 'tree', 'aria-label': 'Folders' })
    expect(wrapper.find('.oc-tree').attributes()).toMatchObject({
      id: 'tree',
      'aria-label': 'Folders'
    })
  })
  it('stays a tree whatever role gets passed', () => {
    const wrapper = getWrapper({ role: 'list' })
    expect(wrapper.find('.oc-tree').attributes('role')).toBe('tree')
  })
  describe('rendering from data', () => {
    const data = [
      { id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }] },
      { id: 'b', label: 'B' }
    ]

    type Node = { id: string }

    function getDataWrapper(props = {}, slots = {}) {
      return mount(OcTree, {
        props: { data, ...props },
        slots,
        global: { plugins: defaultPlugins() }
      })
    }

    // collects the ids of the nodes that get rendered again
    function trackUpdatedNodes(updated: string[]) {
      return {
        updated(this: ComponentPublicInstance) {
          if (this.$options.__name === 'OcTreeNode') {
            updated.push((this.$props as { node: { id: string } }).node.id)
          }
        }
      }
    }

    function item(wrapper: Pick<ReturnType<typeof getDataWrapper>, 'findAll'>, text: string) {
      return wrapper.findAll<HTMLElement>('[role="treeitem"]').find((i) => i.text() === text)
    }

    it('renders the nodes of the first level with their position', () => {
      const wrapper = getDataWrapper()

      expect(wrapper.findAll('[role="treeitem"]').map((i) => i.text())).toEqual(['A', 'B'])
      expect(item(wrapper, 'B').attributes()).toMatchObject({
        'aria-level': '1',
        'aria-posinset': '2',
        'aria-setsize': '2'
      })
    })
    it('renders the nodes below an expanded node', () => {
      const wrapper = getDataWrapper({ expanded: ['a'] })

      expect(item(wrapper, 'A').attributes('aria-expanded')).toBe('true')
      expect(item(wrapper, 'A1').attributes('aria-level')).toBe('2')
    })
    it('makes a node expandable if it has children', () => {
      const wrapper = getDataWrapper()

      expect(item(wrapper, 'A').attributes('aria-expanded')).toBe('false')
      expect(item(wrapper, 'B').attributes('aria-expanded')).toBeUndefined()
    })
    it('expands and collapses a node', async () => {
      const wrapper = getDataWrapper()

      await wrapper.findAll('.oc-tree-item-toggle')[0].trigger('click')
      expect(item(wrapper, 'A1')).toBeDefined()
      expect(wrapper.emitted('update:expanded')[0]).toEqual([['a']])
      expect(wrapper.emitted('expand')[0]).toEqual([data[0]])

      await wrapper.findAll('.oc-tree-item-toggle')[0].trigger('click')
      expect(item(wrapper, 'A1')).toBeUndefined()
      expect(wrapper.emitted('collapse')[0]).toEqual([data[0]])
    })
    it('selects a node', async () => {
      const wrapper = getDataWrapper()

      await item(wrapper, 'B').trigger('click')

      expect(item(wrapper, 'B').attributes('aria-selected')).toBe('true')
      expect(wrapper.emitted('update:selected')[0]).toEqual(['b'])
      expect(wrapper.emitted('select')[0]).toEqual([data[1]])
    })
    it('selects one node, whatever keys the click comes with', async () => {
      const wrapper = getDataWrapper()

      await item(wrapper, 'A').trigger('click')
      await item(wrapper, 'B').trigger('click', { ctrlKey: true })

      expect(wrapper.find('.oc-tree').attributes('aria-multiselectable')).toBeUndefined()
      expect(wrapper.emitted('update:selected')).toEqual([['a'], ['b']])
      expect(item(wrapper, 'A').attributes('aria-selected')).toBe('false')
    })
    describe('selecting several nodes', () => {
      const getSelected = (wrapper: ReturnType<typeof getDataWrapper>) =>
        wrapper.emitted('update:selected').at(-1)[0]

      // the items register with the tree once they got rendered
      async function getMultiWrapper(props = {}) {
        const wrapper = mount(OcTree, {
          props: { data, expanded: ['a'], multiple: true, ...props },
          attachTo: document.body,
          global: { plugins: defaultPlugins() }
        })
        await flushPromises()
        return wrapper
      }

      async function press(
        wrapper: ReturnType<typeof getDataWrapper>,
        text: string,
        init: KeyboardEventInit
      ) {
        const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
        item(wrapper, text).element.dispatchEvent(event)
        await flushPromises()
        return event
      }

      it('tells assistive technology about it', async () => {
        const wrapper = await getMultiWrapper()
        expect(wrapper.find('.oc-tree').attributes('aria-multiselectable')).toBe('true')
        wrapper.unmount()
      })
      it('selects only the node that gets clicked', async () => {
        const wrapper = await getMultiWrapper()

        await item(wrapper, 'A').trigger('click')
        await item(wrapper, 'B').trigger('click')

        expect(getSelected(wrapper)).toEqual(['b'])
        expect(item(wrapper, 'A').attributes('aria-selected')).toBe('false')
        expect(item(wrapper, 'B').attributes('aria-selected')).toBe('true')
        wrapper.unmount()
      })
      it('selects one node more or less with Ctrl, in the order of the tree', async () => {
        const wrapper = await getMultiWrapper()

        await item(wrapper, 'B').trigger('click')
        await item(wrapper, 'A').trigger('click', { ctrlKey: true })
        expect(getSelected(wrapper)).toEqual(['a', 'b'])
        expect(wrapper.emitted('select')).toEqual([[data[1]], [data[0]]])

        await item(wrapper, 'B').trigger('click', { metaKey: true })
        expect(getSelected(wrapper)).toEqual(['a'])
        expect(wrapper.emitted('select')).toHaveLength(2)
        expect(wrapper.emitted('deselect')).toEqual([[data[1]]])
        wrapper.unmount()
      })
      it('tells which nodes got selected and deselected, in the order of the tree', async () => {
        const wrapper = await getMultiWrapper()

        await item(wrapper, 'B').trigger('click')
        await item(wrapper, 'A').trigger('click', { shiftKey: true })
        expect(wrapper.emitted('select')).toEqual([[data[1]], [data[0]], [data[0].children[0]]])

        await item(wrapper, 'A1').trigger('click')
        expect(wrapper.emitted('deselect')).toEqual([[data[0]], [data[1]]])
        expect(wrapper.emitted('select').at(-1)).toEqual([data[0].children[0]])
        wrapper.unmount()
      })
      it('selects all shown nodes up to the one clicked with Shift', async () => {
        const wrapper = await getMultiWrapper()

        await item(wrapper, 'B').trigger('click')
        await item(wrapper, 'A').trigger('click', { shiftKey: true })
        expect(getSelected(wrapper)).toEqual(['a', 'a1', 'b'])

        await item(wrapper, 'A1').trigger('click', { shiftKey: true })
        expect(getSelected(wrapper)).toEqual(['a1', 'b'])
        wrapper.unmount()
      })
      it('leaves the nodes below a collapsed node out of a range', async () => {
        const wrapper = await getMultiWrapper({ expanded: [] })

        await item(wrapper, 'A').trigger('click')
        await item(wrapper, 'B').trigger('click', { shiftKey: true })

        expect(getSelected(wrapper)).toEqual(['a', 'b'])
        wrapper.unmount()
      })
      it('keeps a selected node that is not shown any more', async () => {
        const wrapper = await getMultiWrapper()

        await item(wrapper, 'A1').trigger('click')
        await wrapper.setProps({ expanded: [] })
        await item(wrapper, 'B').trigger('click', { ctrlKey: true })

        expect(getSelected(wrapper)).toEqual(['b', 'a1'])
        wrapper.unmount()
      })
      it('starts a range at the first selected node once its start is not selected any more', async () => {
        const wrapper = await getMultiWrapper()

        await item(wrapper, 'A').trigger('click')
        await wrapper.setProps({ selected: ['b'] })
        await item(wrapper, 'A1').trigger('click', { shiftKey: true })

        expect(getSelected(wrapper)).toEqual(['a1', 'b'])
        wrapper.unmount()
      })
      it('selects only the node clicked with Shift when nothing is selected', async () => {
        const wrapper = await getMultiWrapper()

        await item(wrapper, 'A').trigger('click')
        await wrapper.setProps({ selected: [] })
        await item(wrapper, 'B').trigger('click', { shiftKey: true })

        expect(getSelected(wrapper)).toEqual(['b'])
        wrapper.unmount()
      })
      it('takes the selection it gets', async () => {
        const wrapper = await getMultiWrapper({ selected: ['a1', 'b'] })

        expect(item(wrapper, 'A').attributes('aria-selected')).toBe('false')
        expect(item(wrapper, 'A1').attributes('aria-selected')).toBe('true')
        expect(item(wrapper, 'B').attributes('aria-selected')).toBe('true')
        wrapper.unmount()
      })
      it('selects up to the next and the previous item with Shift and the arrow keys', async () => {
        const wrapper = await getMultiWrapper()
        item(wrapper, 'A').element.focus()

        const event = await press(wrapper, 'A', { key: 'ArrowDown', shiftKey: true })
        expect(event.defaultPrevented).toBe(true)
        expect(document.activeElement.textContent.trim()).toBe('A1')
        expect(getSelected(wrapper)).toEqual(['a', 'a1'])

        await press(wrapper, 'A1', { key: 'ArrowDown', shiftKey: true })
        expect(getSelected(wrapper)).toEqual(['a', 'a1', 'b'])

        await press(wrapper, 'B', { key: 'ArrowUp', shiftKey: true })
        expect(document.activeElement.textContent.trim()).toBe('A1')
        expect(getSelected(wrapper)).toEqual(['a', 'a1'])
        wrapper.unmount()
      })
      it('extends the selection it comes from with Shift and the arrow keys', async () => {
        const wrapper = await getMultiWrapper()
        await item(wrapper, 'A').trigger('click')
        await item(wrapper, 'A1').trigger('click', { shiftKey: true })
        item(wrapper, 'A1').element.focus()

        await press(wrapper, 'A1', { key: 'ArrowDown', shiftKey: true })

        expect(getSelected(wrapper)).toEqual(['a', 'a1', 'b'])
        wrapper.unmount()
      })
      it('selects up to the focused item with Shift+Space', async () => {
        const wrapper = await getMultiWrapper()
        await item(wrapper, 'A').trigger('click')

        const event = await press(wrapper, 'B', { key: ' ', shiftKey: true })

        expect(event.defaultPrevented).toBe(true)
        expect(getSelected(wrapper)).toEqual(['a', 'a1', 'b'])
        wrapper.unmount()
      })
      it('selects up to the first and the last item with Ctrl+Shift+Home and End', async () => {
        const wrapper = await getMultiWrapper()
        await item(wrapper, 'A1').trigger('click')
        item(wrapper, 'A1').element.focus()

        await press(wrapper, 'A1', { key: 'End', ctrlKey: true, shiftKey: true })
        expect(document.activeElement.textContent.trim()).toBe('B')
        expect(getSelected(wrapper)).toEqual(['a1', 'b'])

        await item(wrapper, 'A1').trigger('click')
        await press(wrapper, 'A1', { key: 'Home', ctrlKey: true, shiftKey: true })
        expect(document.activeElement.textContent.trim()).toBe('A')
        expect(getSelected(wrapper)).toEqual(['a', 'a1'])
        wrapper.unmount()
      })
      it('selects one node more or less with Ctrl+Space', async () => {
        const wrapper = await getMultiWrapper()
        await item(wrapper, 'A').trigger('click')

        await press(wrapper, 'B', { key: ' ', ctrlKey: true })
        expect(getSelected(wrapper)).toEqual(['a', 'b'])

        await press(wrapper, 'A', { key: ' ', ctrlKey: true })
        expect(getSelected(wrapper)).toEqual(['b'])
        wrapper.unmount()
      })
      it('selects all shown nodes with Ctrl+A', async () => {
        const wrapper = await getMultiWrapper()

        const event = await press(wrapper, 'B', { key: 'a', ctrlKey: true })

        expect(event.defaultPrevented).toBe(true)
        expect(getSelected(wrapper)).toEqual(['a', 'a1', 'b'])
        wrapper.unmount()
      })
      it('selects only the item with Space and Enter', async () => {
        const wrapper = await getMultiWrapper({ selected: ['a', 'a1'] })

        await press(wrapper, 'B', { key: ' ' })
        expect(getSelected(wrapper)).toEqual(['b'])

        await press(wrapper, 'A', { key: 'Enter' })
        expect(getSelected(wrapper)).toEqual(['a'])
        wrapper.unmount()
      })
    })
    it('leaves keys with Ctrl or Shift alone when it takes one selected node', async () => {
      const wrapper = mount(OcTree, {
        props: { data },
        attachTo: document.body,
        global: { plugins: defaultPlugins() }
      })
      item(wrapper, 'A').element.focus()

      for (const init of [
        { key: 'ArrowDown', shiftKey: true },
        { key: ' ', shiftKey: true },
        { key: 'Home', ctrlKey: true, shiftKey: true },
        { key: 'a', ctrlKey: true },
        { key: ' ', ctrlKey: true }
      ]) {
        const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
        item(wrapper, 'A').element.dispatchEvent(event)
        await flushPromises()
        expect(event.defaultPrevented).toBe(false)
      }

      expect(document.activeElement.textContent.trim()).toBe('A')
      expect(wrapper.emitted('update:selected')).toBeUndefined()
      wrapper.unmount()
    })
    it('reads the nodes with the given keys', () => {
      const wrapper = getDataWrapper({
        data: [{ name: 'x', title: 'X', nodes: [{ name: 'y', title: 'Y' }] }],
        idKey: 'name',
        labelKey: 'title',
        childrenKey: 'nodes',
        expanded: ['x'],
        selected: 'y'
      })

      expect(item(wrapper, 'Y').attributes('aria-selected')).toBe('true')
    })
    it('asks for the nodes below a node instead of reading them', () => {
      const below: Record<string, { id: string; label: string }[]> = {
        x: [{ id: 'y', label: 'Y' }]
      }
      const wrapper = getDataWrapper({
        data: [{ id: 'x', label: 'X' }],
        getChildren: (node: { id: string }) => below[node.id],
        expanded: ['x']
      })

      expect(item(wrapper, 'X').attributes('aria-expanded')).toBe('true')
      expect(item(wrapper, 'Y').attributes('aria-level')).toBe('2')
    })
    it('calls item-props only for the nodes that a change concerns', async () => {
      const below = ref<Record<string, { id: string; label: string }[]>>({ x: [], z: [] })
      const loading = ref<Record<string, boolean>>({ x: false, y: false, z: false })
      const rendered: string[] = []
      const wrapper = getDataWrapper({
        data: [
          { id: 'x', label: 'X' },
          { id: 'z', label: 'Z' }
        ],
        getChildren: (node: { id: string }) => below.value[node.id],
        itemProps: (node: { id: string }) => {
          rendered.push(node.id)
          return { isLoading: loading.value[node.id] }
        },
        expanded: ['x', 'z']
      })
      rendered.length = 0

      below.value.x = [{ id: 'y', label: 'Y' }]
      await flushPromises()
      expect(item(wrapper, 'Y')).toBeDefined()
      expect(rendered).toEqual(['y'])

      rendered.length = 0
      loading.value.z = true
      await flushPromises()
      expect(rendered).toEqual(['z'])
    })
    it('renders only the nodes again that a change concerns', async () => {
      const current = ref('a')
      const updated: string[] = []
      const wrapper = mount(OcTree, {
        props: {
          data,
          expanded: ['a'],
          itemProps: ((node: Node) => ({
            isCurrent: unref(current) === node.id
          })) as TreeItemPropsGetter<object>
        },
        global: {
          plugins: defaultPlugins(),
          mixins: [trackUpdatedNodes(updated)]
        }
      })

      // every node reads it, two of them get other properties from it
      current.value = 'b'
      await flushPromises()
      expect(updated.sort()).toEqual(['a', 'b'])

      updated.length = 0
      await wrapper.setProps({ expanded: ['a', 'b'] })
      expect(updated).toEqual(['b'])

      updated.length = 0
      await wrapper.setProps({ selected: 'a1' })
      expect(updated).toEqual(['a1'])
    })
    it('does not render a node again for the same nodes below it in a new list', async () => {
      const below: Record<string, { id: string; label: string }[]> = {
        x: [{ id: 'x1', label: 'X1' }]
      }
      const shared = ref(0)
      const updated: string[] = []
      const wrapper = mount(OcTree, {
        props: {
          data: [
            { id: 'x', label: 'X' },
            { id: 'z', label: 'Z' }
          ],
          expanded: ['x'],
          // reads something every node depends on and returns a new list every time
          getChildren: ((node: Node) => {
            unref(shared)
            return [...(below[node.id] ?? [])]
          }) as (node: object) => object[]
        },
        global: {
          plugins: defaultPlugins(),
          mixins: [trackUpdatedNodes(updated)]
        }
      })

      shared.value++
      await flushPromises()
      expect(updated).toEqual([])

      // another node in a list of the same length is a change
      below.x = [{ id: 'x2', label: 'X2' }]
      shared.value++
      await flushPromises()
      expect(updated).toContain('x')
      expect(wrapper.findAll('[role="treeitem"]').map((i) => i.text())).toContain('X2')
    })
    it('follows the content of the item slot when it changes with its parent', async () => {
      const wrapper = mount(
        defineComponent({
          components: { OcTree },
          props: { suffixes: { type: Array, default: () => ['one'] } },
          setup: () => ({ data }),
          template: `<div><oc-tree v-for="suffix in suffixes" :key="0" :data="data">
            <template #item="{ node }">{{ node.id }} {{ suffix }}</template>
          </oc-tree></div>`
        }),
        { global: { plugins: defaultPlugins() } }
      )
      expect(item(wrapper, 'b one')).toBeDefined()

      await wrapper.setProps({ suffixes: ['two'] })
      expect(item(wrapper, 'b two')).toBeDefined()
    })
    it('identifies the nodes with get-id instead of a property of theirs', async () => {
      const wrapper = getDataWrapper({
        data: [{ space: 's', path: '/a', label: 'A', children: [{ label: 'A1' }] }],
        getId: (node: { space?: string; path?: string; label: string }) => {
          return node.path ? `${node.space}:${node.path}` : node.label
        },
        expanded: ['s:/a']
      })
      expect(item(wrapper, 'A1')).toBeDefined()

      await item(wrapper, 'A1').trigger('click')
      expect(wrapper.emitted('update:selected')[0]).toEqual(['A1'])

      await wrapper.find('.oc-tree-item-toggle').trigger('click')
      expect(wrapper.emitted('update:expanded')[0]).toEqual([[]])
    })
    it('follows keys and functions that get replaced', async () => {
      const wrapper = getDataWrapper({
        data: [{ id: 'x', name: 'x', label: 'X', children: [{ id: 'x1', label: 'X1' }] }],
        expanded: ['x']
      })
      expect(item(wrapper, 'X1')).toBeDefined()

      await wrapper.setProps({ getChildren: () => [{ id: 'x2', label: 'X2' }] })
      expect(item(wrapper, 'X2')).toBeDefined()

      await wrapper.setProps({ itemProps: () => ({ isLoading: true }) })
      expect(wrapper.findComponent(OcTreeItem).props('isLoading')).toBe(true)

      await wrapper.setProps({ idKey: 'name' as never, expanded: [] })
      expect(wrapper.findAll('[role="treeitem"]')).toHaveLength(1)
      await wrapper.setProps({ expanded: ['x'] })
      expect(wrapper.findAll('[role="treeitem"]')).toHaveLength(2)
    })
    it('calls item-props once per node when it returns computed properties', async () => {
      const current = ref('a')
      const calls: string[] = []
      const updated: string[] = []
      const wrapper = mount(OcTree, {
        props: {
          data,
          itemProps: ((node: Node) => {
            calls.push(node.id)
            return { isCurrent: computed(() => unref(current) === node.id), hasToggle: true }
          }) as TreeItemPropsGetter<object>
        },
        global: { plugins: defaultPlugins(), mixins: [trackUpdatedNodes(updated)] }
      })
      expect(calls).toEqual(['a', 'b'])
      expect(wrapper.findAllComponents(OcTreeItem)[0].props('isCurrent')).toBe(true)
      expect(wrapper.findAllComponents(OcTreeItem)[0].props('hasToggle')).toBe(true)

      current.value = 'b'
      await flushPromises()
      expect(calls).toEqual(['a', 'b'])
      expect(updated.sort()).toEqual(['a', 'b'])
      expect(wrapper.findAllComponents(OcTreeItem)[1].props('isCurrent')).toBe(true)
    })
    it('lets item-props inject, also when it is called again', async () => {
      const suffix = ref('1')
      const wrapper = mount(OcTree, {
        props: {
          data,
          itemProps: () => ({ title: `${inject('title')} ${unref(suffix)}` })
        },
        global: { plugins: defaultPlugins(), provide: { title: 'Injected' } }
      })
      expect(wrapper.findAllComponents(OcTreeItem)[1].vm.$attrs.title).toBe('Injected 1')

      suffix.value = '2'
      await flushPromises()
      expect(wrapper.findAllComponents(OcTreeItem)[1].vm.$attrs.title).toBe('Injected 2')
    })
    it('lets a computed property use what item-props injected', async () => {
      const suffix = ref('1')
      const wrapper = mount(OcTree, {
        props: {
          data,
          itemProps: () => {
            const title = inject('title')
            return { title: computed(() => `${title} ${unref(suffix)}`) }
          }
        },
        global: { plugins: defaultPlugins(), provide: { title: 'Injected' } }
      })

      suffix.value = '2'
      await flushPromises()
      expect(wrapper.findAllComponents(OcTreeItem)[1].vm.$attrs.title).toBe('Injected 2')
    })
    it('passes a ref for the item on as it is', () => {
      const treeItem = ref<ComponentPublicInstance>()
      getDataWrapper({ data: [data[1]], itemProps: () => ({ ref: treeItem }) })
      expect(unref(treeItem)).toBeTruthy()
    })
    it.each([
      { itemProps: { isExpandable: undefined }, label: 'B', isExpandable: true },
      { itemProps: { 'is-expandable': false }, label: 'A', isExpandable: false },
      { itemProps: { isExpandable: false }, label: 'A', isExpandable: false },
      { itemProps: {}, label: 'B', isExpandable: false }
    ])(
      'lets item-props $itemProps decide whether a node is expandable',
      ({ itemProps, label, isExpandable }) => {
        const wrapper = getDataWrapper({ itemProps: () => itemProps })
        const treeItem = wrapper.findAllComponents(OcTreeItem).find((i) => i.text() === label)
        expect(treeItem.props('isExpandable')).toBe(isExpandable)
      }
    )
    it('calls item-props again for a node that gets replaced', async () => {
      const wrapper = getDataWrapper({
        data: [{ id: 'x', label: 'X', isLoading: false }],
        itemProps: (node: { isLoading: boolean }) => ({ isLoading: computed(() => node.isLoading) })
      })

      await wrapper.setProps({ data: [{ id: 'x', label: 'X', isLoading: true }] })
      expect(wrapper.findComponent(OcTreeItem).props('isLoading')).toBe(true)
    })
    it('does not ask a collapsed node for the nodes below it when it says whether it has some', async () => {
      const asked: string[] = []
      const wrapper = getDataWrapper({
        data: [{ id: 'x', label: 'X' }],
        getChildren: (node: { id: string }) => {
          asked.push(node.id)
          return node.id === 'x' ? [{ id: 'x1', label: 'X1' }] : []
        },
        itemProps: () => ({ isExpandable: true })
      })
      expect(asked).toEqual([])
      expect(wrapper.findComponent(OcTreeItem).props('isExpandable')).toBe(true)

      await wrapper.setProps({ expanded: ['x'] })
      expect(asked).toEqual(['x'])
      expect(item(wrapper, 'X1')).toBeDefined()
    })
    it('notices properties that replace others of the same number', async () => {
      const current = ref(false)
      const wrapper = getDataWrapper({
        data: [{ id: 'x', label: 'X' }],
        itemProps: (): { isCurrent?: boolean; isLoading?: boolean } => {
          return unref(current) ? { isCurrent: true } : { isLoading: undefined }
        }
      })

      current.value = true
      await flushPromises()
      expect(wrapper.findComponent(OcTreeItem).props('isCurrent')).toBe(true)
    })
    it('shows a label that is no text like a template does', () => {
      const wrapper = getDataWrapper({ data: [{ id: 'x', label: { de: 'Ordner' } }] })

      expect(wrapper.find('[role="treeitem"]').text()).toContain('"de": "Ordner"')
    })
    it('shows the label of a node when the item slot renders nothing for it', () => {
      const wrapper = mount(
        defineComponent({
          components: { OcTree },
          setup: () => ({ data }),
          template: `<oc-tree :data="data">
            <template #item="{ node }"><b v-if="node.id === 'a'">custom</b></template>
          </oc-tree>`
        }),
        { global: { plugins: defaultPlugins() } }
      )

      expect(item(wrapper, 'custom')).toBeDefined()
      expect(item(wrapper, 'B')).toBeDefined()
    })
    it('follows an item slot that gets added and removed', async () => {
      const wrapper = mount(
        defineComponent({
          components: { OcTree },
          props: { custom: { type: Boolean, default: false } },
          setup: () => ({ data }),
          template: `<oc-tree :data="data">
            <template v-if="custom" #item="{ node }">custom {{ node.id }}</template>
          </oc-tree>`
        }),
        { global: { plugins: defaultPlugins() } }
      )
      expect(item(wrapper, 'B')).toBeDefined()

      await wrapper.setProps({ custom: true })
      expect(item(wrapper, 'custom b')).toBeDefined()

      await wrapper.setProps({ custom: false })
      expect(item(wrapper, 'B')).toBeDefined()
    })
    it('keeps its items, the expanded nodes and the focus when the data gets replaced', async () => {
      const wrapper = mount(OcTree, {
        props: { data, expanded: ['a'] },
        attachTo: document.body,
        global: { plugins: defaultPlugins() }
      })
      await flushPromises()
      const elements = wrapper.findAll('[role="treeitem"]').map((i) => i.element)
      item(wrapper, 'A1').element.focus()

      await wrapper.setProps({
        data: [
          {
            id: 'a',
            label: 'A',
            children: [
              { id: 'a1', label: 'A1' },
              { id: 'a2', label: 'A2' }
            ]
          },
          { id: 'b', label: 'B renamed' }
        ]
      })

      expect(wrapper.findAll('[role="treeitem"]').map((i) => i.text())).toEqual([
        'A',
        'A1',
        'A2',
        'B renamed'
      ])
      expect(item(wrapper, 'A').element).toBe(elements[0])
      expect(item(wrapper, 'A1').element).toBe(elements[1])
      expect(item(wrapper, 'B renamed').element).toBe(elements[2])
      expect(document.activeElement).toBe(elements[1])
      wrapper.unmount()
    })
    it('only takes the names of fitting properties of a node as keys', () => {
      interface Folder {
        id: string
        name: string
        size: number
        folders?: Folder[]
      }

      expectTypeOf<TreeNodeKey<Folder, TreeNodeId>>().toEqualTypeOf<'id' | 'name' | 'size'>()
      expectTypeOf<TreeNodeKey<Folder, Folder[]>>().toEqualTypeOf<'folders'>()
      // a tree that doesn't say what its nodes are takes any name
      expectTypeOf<TreeNodeKey<any, TreeNodeId>>().toEqualTypeOf<string>()
    })
    it('is found with its props in the test of a component that uses it', () => {
      const wrapper = mount(
        defineComponent({
          components: { OcTree },
          setup: () => ({ data }),
          template: '<div><oc-tree :data="data" /></div>'
        }),
        { global: { plugins: defaultPlugins() } }
      )

      const tree = wrapper.findGenericComponent(OcTree<(typeof data)[number]>)
      expect(tree.props('data').map(({ label }) => label)).toEqual(['A', 'B'])
      expect(wrapper.findAllGenericComponents(OcTree)).toHaveLength(1)
      // the same as functions, for tests without the setup
      expect(findGenericComponent(wrapper, OcTree).props('expanded')).toEqual([])
      expect(findAllGenericComponents(wrapper, OcTree)).toHaveLength(1)
    })
    it('passes the properties and attributes for the item of a node on to it', () => {
      const wrapper = getDataWrapper({
        itemProps: (node: { id: string }) =>
          node.id === 'b' ? { isExpandable: true, isLoading: true, 'data-test': 'b' } : undefined
      })

      expect(item(wrapper, 'B').attributes()).toMatchObject({
        'aria-expanded': 'false',
        'aria-busy': 'true'
      })
      expect(wrapper.find('[data-test="b"]').exists()).toBe(true)
    })
    it('renders the content of an item with the item slot', () => {
      const wrapper = getDataWrapper(
        {},
        { item: `<template #item="{ node, level }">{{ node.id }}:{{ level }}</template>` }
      )

      expect(wrapper.findAll('[role="treeitem"]').map((i) => i.text())).toEqual(['a:0', 'b:0'])
    })
    it('moves through the items with the keyboard', async () => {
      const wrapper = mount(OcTree, {
        props: { data },
        attachTo: document.body,
        global: { plugins: defaultPlugins() }
      })
      item(wrapper, 'A').element.focus()

      await flushPromises()

      // the first one expands the item, the second one moves to its first child
      for (let press = 0; press < 2; press++) {
        const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
        item(wrapper, 'A').element.dispatchEvent(event)
        await flushPromises()
      }

      expect(document.activeElement.textContent.trim()).toBe('A1')
      wrapper.unmount()
    })
  })

  describe('announcing that an item loads', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('announces it and stops when the item is done', async () => {
      const isLoading = ref(false)
      const wrapper = mount(
        defineComponent({
          components: { OcTree, OcTreeItem },
          setup: () => ({ isLoading }),
          template: `<oc-tree><oc-tree-item :level="0" :is-loading="isLoading">a</oc-tree-item></oc-tree>`
        }),
        { global: { plugins: defaultPlugins() } }
      )
      async function announced() {
        await wrapper.vm.$nextTick()
        vi.runAllTimers()
        await wrapper.vm.$nextTick()
        return wrapper.find('.oc-tree-announcer').text()
      }

      isLoading.value = true
      expect(await announced()).toBe('Loading')

      isLoading.value = false
      expect(await announced()).toBe('')
    })
  })

  describe('announcing', () => {
    const drop = { isAllowed: () => false, handler: vi.fn(), notAllowedMessage: () => 'No way' }

    function getTreeWrapper() {
      return mount(
        defineComponent({
          components: { OcTree, OcTreeItem },
          setup: () => ({ drop }),
          template: `<oc-tree>
            <oc-tree-item :level="0" :drop="drop">a</oc-tree-item>
            <oc-tree-item :level="0" :drop="drop">b</oc-tree-item>
          </oc-tree>`
        }),
        { global: { plugins: defaultPlugins() } }
      )
    }

    async function dragOver(wrapper: ReturnType<typeof getTreeWrapper>, index: number) {
      const event = new Event('dragover', { bubbles: true, cancelable: true })
      wrapper.findAll('.oc-tree-item-row')[index].element.dispatchEvent(event)
      await wrapper.vm.$nextTick()
      await wrapper.vm.$nextTick()
    }

    async function announced(wrapper: ReturnType<typeof getTreeWrapper>) {
      vi.runAllTimers()
      await wrapper.vm.$nextTick()
      return wrapper.find('.oc-tree-announcer').text()
    }

    beforeEach(() => {
      vi.useFakeTimers()
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('announces why a drag can not be dropped onto one of its items', async () => {
      const wrapper = getTreeWrapper()

      await dragOver(wrapper, 0)

      expect(await announced(wrapper)).toBe('No way')
    })
    it('announces the same reason again for the next item', async () => {
      const wrapper = getTreeWrapper()
      await dragOver(wrapper, 0)
      await announced(wrapper)

      await dragOver(wrapper, 1)

      expect(wrapper.find('.oc-tree-announcer').text()).toBe('')
      expect(await announced(wrapper)).toBe('No way')
    })
    it('stops announcing when the drag leaves, also one from outside that never ends here', async () => {
      const wrapper = getTreeWrapper()
      await dragOver(wrapper, 0)
      await announced(wrapper)

      wrapper
        .findAll('.oc-tree-item-row')[0]
        .element.dispatchEvent(new Event('dragleave', { bubbles: true }))
      await wrapper.vm.$nextTick()

      expect(await announced(wrapper)).toBe('')
    })
    it('keeps announcing for the item the drag moved to when the one before clears', async () => {
      const wrapper = getTreeWrapper()
      await dragOver(wrapper, 0)
      await dragOver(wrapper, 1)

      wrapper
        .findAll('.oc-tree-item-row')[0]
        .element.dispatchEvent(new Event('dragleave', { bubbles: true }))
      await wrapper.vm.$nextTick()

      expect(await announced(wrapper)).toBe('No way')
    })
    it('stops announcing when the drag ends', async () => {
      const wrapper = getTreeWrapper()
      await dragOver(wrapper, 0)
      await announced(wrapper)

      document.dispatchEvent(new Event('dragend'))

      expect(await announced(wrapper)).toBe('')
    })
  })
  describe('loading the nodes below a node', () => {
    type Node = { id: string; label: string; children?: Node[] }

    function getNodes(): Node[] {
      return [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' }
      ]
    }

    function getLoadingWrapper(props = {}) {
      return mount(OcTree, {
        props: { data: getNodes(), ...props },
        global: { plugins: defaultPlugins() }
      })
    }

    function texts(wrapper: ReturnType<typeof getLoadingWrapper>) {
      return wrapper.findAll('[role="treeitem"]').map((i) => i.text())
    }

    function treeItem(wrapper: ReturnType<typeof getLoadingWrapper>, text: string) {
      return wrapper
        .findAllComponents(OcTreeItem)
        .find((i) => i.find('[role="treeitem"]').text() === text)
    }

    function below(node: Node): Node[] {
      return node.id.length < 3 ? [{ id: `${node.id}1`, label: `${node.id.toUpperCase()}1` }] : []
    }

    it('makes a node expandable as long as nobody knows the nodes below it', () => {
      const wrapper = getLoadingWrapper({ loadChildren: vi.fn() })

      expect(treeItem(wrapper, 'A').props('isExpandable')).toBe(true)
    })
    it('does not load the nodes below a collapsed node', () => {
      const loadChildren = vi.fn()
      getLoadingWrapper({ loadChildren })

      expect(loadChildren).not.toHaveBeenCalled()
    })
    it('loads and shows the nodes below a node that gets expanded', async () => {
      const loadChildren = vi.fn((node: Node) => Promise.resolve(below(node)))
      const wrapper = getLoadingWrapper({ loadChildren })

      await wrapper.setProps({ expanded: ['a'] })
      expect(loadChildren).toHaveBeenCalledTimes(1)
      expect(loadChildren.mock.calls[0][0].id).toBe('a')
      expect(treeItem(wrapper, 'A').props('isLoading')).toBe(true)

      await flushPromises()
      expect(treeItem(wrapper, 'A').props('isLoading')).toBe(false)
      expect(texts(wrapper)).toEqual(['A', 'A1', 'B'])
    })
    it('loads the nodes of all levels that are expanded from the start', async () => {
      const loadChildren = vi.fn((node: Node) => Promise.resolve(below(node)))
      const wrapper = getLoadingWrapper({ loadChildren, expanded: ['a', 'a1', 'b'] })
      await flushPromises()

      expect(loadChildren.mock.calls.map(([node]) => node.id).sort()).toEqual(['a', 'a1', 'b'])
      expect(texts(wrapper)).toEqual(['A', 'A1', 'A11', 'B', 'B1'])
    })
    it('loads the nodes below a node again when it gets expanded again', async () => {
      let suffix = '1'
      const loadChildren = vi.fn((node: Node) =>
        Promise.resolve([{ id: node.id + suffix, label: node.label + suffix }])
      )
      const wrapper = getLoadingWrapper({ loadChildren, expanded: ['a'] })
      await flushPromises()

      suffix = '2'
      await wrapper.setProps({ expanded: [] })
      await wrapper.setProps({ expanded: ['a'] })
      expect(loadChildren).toHaveBeenCalledTimes(2)
      expect(texts(wrapper)).toEqual(['A', 'A1', 'B'])
      expect(treeItem(wrapper, 'A').props('isLoading')).toBe(false)

      await flushPromises()
      expect(texts(wrapper)).toEqual(['A', 'A2', 'B'])
    })
    it('loads the expanded nodes below a node again as well when it gets expanded again', async () => {
      const loadChildren = vi.fn((node: Node) => Promise.resolve(below(node)))
      const wrapper = getLoadingWrapper({ loadChildren, expanded: ['a', 'a1'] })
      await flushPromises()
      loadChildren.mockClear()

      await wrapper.setProps({ expanded: ['a1'] })
      await wrapper.setProps({ expanded: ['a', 'a1'] })
      await flushPromises()
      expect(loadChildren.mock.calls.map(([node]) => node.id)).toEqual(['a', 'a1'])
      expect(texts(wrapper)).toEqual(['A', 'A1', 'A11', 'B'])
    })
    it('shows the nodes a node comes with until the loaded ones replace them', async () => {
      const loadChildren = vi.fn(() => Promise.resolve([{ id: 'a2', label: 'A2' }]))
      const data = [{ id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }] }]
      const wrapper = getLoadingWrapper({ data, loadChildren, expanded: ['a'] })
      expect(texts(wrapper)).toEqual(['A', 'A1'])

      await flushPromises()
      expect(texts(wrapper)).toEqual(['A', 'A2'])
    })
    it('does not load again as long as a node stays expanded', async () => {
      const loadChildren = vi.fn((node: Node) => Promise.resolve(below(node)))
      const wrapper = getLoadingWrapper({ loadChildren, expanded: ['a'] })
      await flushPromises()

      await wrapper.setProps({ expanded: ['a', 'b'] })
      await wrapper.setProps({ selected: 'a1' })
      await flushPromises()
      expect(loadChildren.mock.calls.map(([node]) => node.id)).toEqual(['a', 'b'])
    })
    it('stops showing a node as expandable that turned out to have no nodes below it', async () => {
      const wrapper = getLoadingWrapper({
        loadChildren: () => Promise.resolve([]),
        expanded: ['a']
      })
      await flushPromises()

      expect(treeItem(wrapper, 'A').props('isExpandable')).toBe(false)
      expect(treeItem(wrapper, 'B').props('isExpandable')).toBe(true)
    })
    it('reads the loaded nodes from where get-children finds them', async () => {
      const store = ref<Record<string, Node[]>>({})
      const loadChildren = vi.fn((node: Node) => {
        store.value = { ...unref(store), [node.id]: below(node) }
      })
      const wrapper = getLoadingWrapper({
        loadChildren,
        getChildren: (node: Node) => unref(store)[node.id],
        expanded: ['a']
      })
      await flushPromises()

      expect(texts(wrapper)).toEqual(['A', 'A1', 'B'])
      expect(loadChildren).toHaveBeenCalledTimes(1)
    })
    it('does not keep loading when the nodes stay unknown', async () => {
      const loadChildren = vi.fn(() => Promise.resolve())
      const wrapper = getLoadingWrapper({ loadChildren, expanded: ['a'] })
      await flushPromises()
      await flushPromises()

      expect(loadChildren).toHaveBeenCalledTimes(1)
      expect(treeItem(wrapper, 'A').props('isLoading')).toBe(false)
    })
    it('keeps the nodes of a node that failed to load them again', async () => {
      const loadChildren = vi
        .fn<(node: Node) => Promise<Node[]>>()
        .mockImplementationOnce((node) => Promise.resolve(below(node)))
        .mockRejectedValue(new Error('offline'))
      const wrapper = getLoadingWrapper({ loadChildren, expanded: ['a'] })
      await flushPromises()

      await wrapper.setProps({ expanded: [] })
      await wrapper.setProps({ expanded: ['a'] })
      await flushPromises()
      expect(wrapper.emitted('loadError')).toHaveLength(1)
      expect(wrapper.emitted('update:expanded')).toBeUndefined()
      expect(texts(wrapper)).toEqual(['A', 'A1', 'B'])
    })
    it('loads the nodes it keeps again when asked to', async () => {
      let suffix = '1'
      const loadChildren = vi.fn((node: Node) =>
        Promise.resolve([{ id: node.id + suffix, label: node.label + suffix }])
      )
      const data = getNodes()
      const wrapper = getLoadingWrapper({ data, loadChildren, expanded: ['a'] })
      await flushPromises()
      expect(texts(wrapper)).toEqual(['A', 'A1', 'B'])

      suffix = '2'
      ;(wrapper.vm as unknown as { reloadChildren: (node: Node) => void }).reloadChildren(data[0])
      await flushPromises()
      expect(texts(wrapper)).toEqual(['A', 'A2', 'B'])
    })
    it('loads the expanded nodes below a node again as well when asked to', async () => {
      const loadChildren = vi.fn((node: Node) => Promise.resolve(below(node)))
      const data = getNodes()
      const wrapper = getLoadingWrapper({ data, loadChildren, expanded: ['a', 'a1', 'b'] })
      await flushPromises()
      loadChildren.mockClear()

      ;(wrapper.vm as unknown as { reloadChildren: (node: Node) => void }).reloadChildren(data[0])
      await flushPromises()
      expect(loadChildren.mock.calls.map(([node]) => node.id).sort()).toEqual(['a', 'a1'])
    })
    it('emits expand before it asks for the nodes below the node', async () => {
      const calls: string[] = []
      const wrapper = getLoadingWrapper({
        onExpand: () => calls.push('expand'),
        loadChildren: (node: Node) => {
          calls.push('load')
          return below(node)
        }
      })

      await wrapper.findAll('.oc-tree-item-toggle').at(-1).trigger('click')
      await flushPromises()

      expect(calls).toEqual(['expand', 'load'])
    })
    it('tells why it asks for the nodes below a node', async () => {
      const reasons: string[] = []
      const data = getNodes()
      const loadChildren = (node: Node, { reason }: { reason: string }) => {
        reasons.push(`${node.id}: ${reason}`)
        return below(node)
      }
      const wrapper = getLoadingWrapper({ data, loadChildren, expanded: ['a', 'a1'] })
      await flushPromises()
      expect(reasons).toEqual(['a: show', 'a1: show'])

      reasons.length = 0
      await wrapper.findAll('.oc-tree-item-toggle').at(-1).trigger('click')
      await flushPromises()
      expect(reasons).toEqual(['b: expand'])

      reasons.length = 0
      ;(wrapper.vm as unknown as { reloadChildren: (node: Node) => void }).reloadChildren(data[1])
      await flushPromises()
      expect(reasons).toEqual(['b: reload'])

      reasons.length = 0
      await wrapper.findAll('.oc-tree-item-toggle')[0].trigger('click')
      await wrapper.findAll('.oc-tree-item-toggle')[0].trigger('click')
      await flushPromises()
      expect(reasons).toEqual(['a: expand', 'a1: show'])
    })
    it('aborts a load whose result it does not need any more', async () => {
      const signals: AbortSignal[] = []
      const data = getNodes()
      const loadChildren = (node: Node, { signal }: { signal: AbortSignal }) => {
        signals.push(signal)
        return new Promise<Node[]>((resolve) => {
          signal.addEventListener('abort', () => resolve([{ id: 'old', label: 'Old' }]))
        })
      }
      const wrapper = getLoadingWrapper({ data, loadChildren, expanded: ['a', 'b'] })
      await flushPromises()
      expect(signals.map((signal) => signal.aborted)).toEqual([false, false])

      ;(wrapper.vm as unknown as { reloadChildren: (node: Node) => void }).reloadChildren(data[0])
      await flushPromises()
      expect(signals.map((signal) => signal.aborted)).toEqual([true, false, false])
      expect(texts(wrapper)).toEqual(['A', 'B'])

      wrapper.unmount()
      expect(signals.every((signal) => signal.aborted)).toBe(true)
    })
    it('aborts the loads of a node that gets collapsed and of the nodes below it', async () => {
      const signals: Record<string, AbortSignal> = {}
      const loadChildren = (node: Node, { signal }: { signal: AbortSignal }) => {
        signals[node.id] = signal
        return node.id === 'a' ? below(node) : new Promise<Node[]>(() => {})
      }
      const wrapper = getLoadingWrapper({ loadChildren, expanded: ['a', 'a1', 'b'] })
      await flushPromises()
      expect([signals.a1.aborted, signals.b.aborted]).toEqual([false, false])

      await wrapper.findAll('.oc-tree-item-toggle').at(-1).trigger('click')
      expect([signals.a1.aborted, signals.b.aborted]).toEqual([false, true])

      await wrapper.findAll('.oc-tree-item-toggle')[0].trigger('click')
      expect(signals.a1.aborted).toBe(true)

      await wrapper.findAll('.oc-tree-item-toggle').at(-1).trigger('click')
      await flushPromises()
      expect(signals.b.aborted).toBe(false)
      expect(treeItem(wrapper, 'B').props('isLoading')).toBe(true)
    })
    it('collapses a node whose nodes could not be loaded and tells about it', async () => {
      const error = new Error('offline')
      const wrapper = getLoadingWrapper({
        loadChildren: () => Promise.reject(error),
        expanded: ['a']
      })
      await flushPromises()

      expect(wrapper.emitted('update:expanded').at(-1)).toEqual([[]])
      expect(wrapper.emitted('loadError')[0][0]).toMatchObject({ id: 'a' })
      expect(wrapper.emitted('loadError')[0][1]).toBe(error)
      expect(treeItem(wrapper, 'A').props('isLoading')).toBe(false)
      expect(treeItem(wrapper, 'A').props('isExpandable')).toBe(true)
    })
    it('tries again when a node gets expanded whose nodes could not be loaded', async () => {
      const loadChildren = vi
        .fn<(node: Node) => Promise<Node[]>>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockImplementation((node) => Promise.resolve(below(node)))
      const wrapper = getLoadingWrapper({ loadChildren, expanded: ['a'] })
      await flushPromises()

      await wrapper.setProps({ expanded: [] })
      await wrapper.setProps({ expanded: ['a'] })
      await flushPromises()
      expect(texts(wrapper)).toEqual(['A', 'A1', 'B'])
    })
    it('lets item-props say otherwise', async () => {
      const wrapper = getLoadingWrapper({
        loadChildren: () => new Promise(() => undefined),
        itemProps: () => ({ isLoading: false, isExpandable: false }),
        expanded: ['a']
      })
      await flushPromises()

      expect(treeItem(wrapper, 'A').props('isLoading')).toBe(false)
      expect(treeItem(wrapper, 'A').props('isExpandable')).toBe(false)
    })
    it('still emits expand for a node the user expands', async () => {
      const wrapper = getLoadingWrapper({ loadChildren: (node: Node) => below(node) })

      await wrapper.find('.oc-tree-item-toggle').trigger('click')
      await flushPromises()
      expect(wrapper.emitted('expand')[0][0]).toMatchObject({ id: 'a' })
      expect(texts(wrapper)).toEqual(['A', 'A1', 'B'])
    })
  })
})
