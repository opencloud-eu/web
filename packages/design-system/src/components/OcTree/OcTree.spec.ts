import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { defineComponent } from 'vue'
import OcHiddenAnnouncer from '../OcHiddenAnnouncer/OcHiddenAnnouncer.vue'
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
  it('announces why a drag can not be dropped onto one of its items', async () => {
    const drop = { isAllowed: () => false, handler: vi.fn(), notAllowedMessage: () => 'No way' }
    const wrapper = mount(
      defineComponent({
        components: { OcTree, OcTreeItem },
        setup: () => ({ drop }),
        template: '<oc-tree><oc-tree-item :level="0" :drop="drop">name</oc-tree-item></oc-tree>'
      }),
      { global: { plugins: defaultPlugins() } }
    )

    const event = new Event('dragover', { bubbles: true, cancelable: true })
    wrapper.find('.oc-tree-item-row').element.dispatchEvent(event)
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()

    expect(wrapper.findComponent(OcHiddenAnnouncer).props('announcement')).toBe('No way')
  })
})
