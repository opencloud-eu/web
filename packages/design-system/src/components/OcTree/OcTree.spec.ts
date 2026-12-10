import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { defineComponent, ref } from 'vue'
import OcTree from './OcTree.vue'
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
