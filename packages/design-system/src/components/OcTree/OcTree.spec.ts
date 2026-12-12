import {
  defaultPlugins,
  findAllGenericComponents,
  findGenericComponent,
  mount
} from '@opencloud-eu/web-test-helpers'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import OcTree from './OcTree.vue'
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

    function getDataWrapper(props = {}, slots = {}) {
      return mount(OcTree, {
        props: { data, ...props },
        slots,
        global: { plugins: defaultPlugins() }
      })
    }

    function item(wrapper: ReturnType<typeof getDataWrapper>, text: string) {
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
    it('renders only the node again whose children or properties changed', async () => {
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
      expect(rendered).toEqual(['x', 'y'])

      rendered.length = 0
      loading.value.z = true
      await flushPromises()
      expect(rendered).toEqual(['z'])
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
})
