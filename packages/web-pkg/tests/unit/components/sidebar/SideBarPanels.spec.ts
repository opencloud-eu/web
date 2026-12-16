import SideBarPanels from '../../../../src/components/SideBar/SideBarPanels.vue'
import { SideBarPanel, SideBarPanelContext } from '../../../../src/components/SideBar/types'
import { defaultPlugins, mount, PartialComponentProps } from '@opencloud-eu/web-test-helpers'
import { defineComponent, nextTick } from 'vue'

const panelComponent = defineComponent({ template: '<div>content</div>' })
const rootPanel = {
  name: 'details',
  icon: 'information',
  title: () => 'Details',
  isVisible: () => true,
  isRoot: () => true,
  component: panelComponent,
  componentAttrs: () => ({})
} as SideBarPanel<unknown, unknown, unknown>
const versionsPanel = {
  name: 'versions',
  icon: 'history',
  title: () => 'Versions',
  isVisible: () => true,
  isRoot: () => false,
  component: panelComponent,
  componentAttrs: () => ({})
} as SideBarPanel<unknown, unknown, unknown>

describe('SideBarPanels', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('focuses the back button when a sub panel opens', async () => {
    const { wrapper } = createWrapper()

    await wrapper.find('#sidebar-panel-versions-select').trigger('click')
    await nextTick()

    expect(document.activeElement).toBe(
      wrapper.find('#sidebar-panel-versions .header__back').element
    )
  })
  it('focuses the select button of the sub panel when going back', async () => {
    const { wrapper } = createWrapper({ props: { activePanel: 'versions' } })

    await wrapper.find('#sidebar-panel-versions .header__back').trigger('click')
    await nextTick()

    expect(document.activeElement).toBe(wrapper.find('#sidebar-panel-versions-select').element)
  })
  it('focuses the back button when a sub panel opens from outside while focus is inside', async () => {
    const { wrapper } = createWrapper()
    wrapper.find<HTMLElement>('#sidebar-panel-versions-select').element.focus()

    await wrapper.setProps({ activePanel: 'versions' })

    expect(document.activeElement).toBe(
      wrapper.find('#sidebar-panel-versions .header__back').element
    )
  })
  it('does not move the focus when the panel changes from outside', async () => {
    const { wrapper } = createWrapper({ props: { activePanel: 'versions' } })
    ;(document.activeElement as HTMLElement)?.blur()

    await wrapper.setProps({ activePanel: null })

    expect(document.activeElement).toBe(document.body)
  })
})

function createWrapper({
  props = {}
}: { props?: PartialComponentProps<typeof SideBarPanels> } = {}) {
  const wrapper = mount(SideBarPanels, {
    attachTo: document.body,
    props: {
      loading: false,
      availablePanels: [rootPanel, versionsPanel],
      panelContext: {} as SideBarPanelContext<unknown, unknown, unknown>,
      activePanel: null,
      onSelectPanel: (activePanel: string) => wrapper.setProps({ activePanel }),
      ...props
    },
    global: { plugins: defaultPlugins(), stubs: { OcButton: false } }
  })
  return { wrapper }
}
