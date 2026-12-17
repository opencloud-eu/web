import CustomComponentTarget from '../../../src/components/CustomComponentTarget.vue'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import {
  CustomComponentExtension,
  Extension,
  ExtensionPoint,
  ExtensionPreferenceItem,
  useExtensionPreferencesStore,
  useExtensionRegistry
} from '../../../src'
import { mock } from 'vitest-mock-extended'
import { h, SetupContext } from 'vue'

const selectors = {
  target: '[data-testid="custom-component-target"]'
}

describe('CustomComponentTarget', () => {
  const mockExtensionPointSingle = mock<ExtensionPoint<CustomComponentExtension>>({
    id: 'dummy-extension-point-single',
    extensionType: 'customComponent',
    multiple: false
  })
  const mockExtensionPointMulti = mock<ExtensionPoint<CustomComponentExtension>>({
    id: 'dummy-extension-point-multi',
    extensionType: 'customComponent',
    multiple: true
  })

  describe('no extensions match the extension point', () => {
    it.each([mockExtensionPointSingle, mockExtensionPointMulti])(
      'renders nothing',
      (extensionPoint) => {
        const { wrapper } = getWrapper({
          extensionPoint,
          extensions: []
        })
        expect(wrapper.find(selectors.target).exists()).toBeFalsy()
      }
    )
  })

  describe('exactly 1 extension matches the extension point', () => {
    it.each([mockExtensionPointSingle, mockExtensionPointMulti])(
      'renders 1 component',
      (extensionPoint) => {
        const extensionId = 'custom-1'
        const { wrapper } = getWrapper({
          extensionPoint,
          extensions: [createExtensionMock(extensionId, extensionPoint.id)]
        })
        expect(wrapper.find(selectors.target).exists()).toBeTruthy()
      }
    )
  })

  it('hands the values of its place to the components, on top of their own', () => {
    const extension = mock<CustomComponentExtension>({
      id: 'custom-1',
      type: 'customComponent',
      extensionPointIds: [mockExtensionPointSingle.id],
      content: (props: Record<string, unknown>) => [
        h('p', { 'data-testid': 'custom-component-target' }, JSON.stringify(props))
      ],
      componentProps: () => ({ own: 'value', progress: 1 })
    })
    const { wrapper } = getWrapper({
      extensionPoint: mockExtensionPointSingle,
      extensions: [extension],
      componentProps: { progress: 40 }
    })

    expect(JSON.parse(wrapper.get(selectors.target).text())).toEqual({ own: 'value', progress: 40 })
  })

  it('passes its slots on to the components', () => {
    const extension = mock<CustomComponentExtension>({
      id: 'custom-1',
      type: 'customComponent',
      extensionPointIds: [mockExtensionPointSingle.id],
      content: (_: unknown, { slots }: SetupContext) => [
        h('p', { 'data-testid': 'custom-component-target' }, slots.label?.({ percent: 40 }))
      ]
    })
    const { wrapper } = getWrapper({
      extensionPoint: mockExtensionPointSingle,
      extensions: [extension],
      slots: { label: ({ percent }: { percent: number }) => `${percent} %` }
    })

    expect(wrapper.get(selectors.target).text()).toBe('40 %')
  })

  it('passes its attributes on to the components', () => {
    const extensionMocks = ['custom-1', 'custom-2'].map((id) =>
      mock<CustomComponentExtension>({
        id,
        type: 'customComponent',
        extensionPointIds: [mockExtensionPointMulti.id],
        content: () => h('p', { 'data-testid': 'custom-component-target' })
      })
    )
    const { wrapper } = getWrapper({
      extensionPoint: mockExtensionPointMulti,
      extensions: extensionMocks,
      attrs: { class: 'from-the-place' }
    })

    expect(wrapper.findAll(`${selectors.target}.from-the-place`).length).toBe(2)
  })

  describe('multiple extensions match the extension point', () => {
    describe('extension point allows only 1 extension', () => {
      it('renders 1 component, respecting the user preference', () => {
        const extensionMocks = ['custom-1', 'custom-2'].map((id) =>
          createExtensionMock(id, mockExtensionPointSingle.id)
        )
        const { wrapper } = getWrapper({
          extensionPoint: mockExtensionPointSingle,
          extensions: extensionMocks,
          preference: mock<ExtensionPreferenceItem>({
            extensionPointId: mockExtensionPointSingle.id,
            selectedExtensionIds: [extensionMocks[1].id]
          })
        })
        expect(wrapper.findAll(selectors.target).length).toBe(1)
      })
    })

    describe('multiple extensions match the extension point', () => {
      it('renders n components', () => {
        const extensionMocks = ['custom-1', 'custom-2'].map((id) =>
          createExtensionMock(id, mockExtensionPointMulti.id)
        )
        const { wrapper } = getWrapper({
          extensionPoint: mockExtensionPointMulti,
          extensions: extensionMocks
        })
        expect(wrapper.findAll(selectors.target).length).toBe(extensionMocks.length)
      })
    })
  })
})

function getWrapper({
  extensionPoint,
  extensions,
  preference,
  componentProps,
  slots,
  attrs
}: {
  extensionPoint: ExtensionPoint<CustomComponentExtension>
  extensions: Extension[]
  preference?: ExtensionPreferenceItem
  componentProps?: Record<string, unknown>
  slots?: Record<string, (props: any) => string>
  attrs?: Record<string, unknown>
}) {
  const plugins = defaultPlugins()

  const { getExtensionPreference } = useExtensionPreferencesStore()
  vi.mocked(getExtensionPreference).mockReturnValue(preference)

  const { requestExtensions } = useExtensionRegistry()
  vi.mocked(requestExtensions).mockReturnValue(extensions)

  const mocks = defaultComponentMocks()

  return {
    mocks,
    wrapper: mount(CustomComponentTarget, {
      props: {
        extensionPoint,
        componentProps
      },
      slots,
      attrs,
      global: {
        plugins,
        mocks,
        provide: mocks,
        stubs: { OcCheckbox: true }
      }
    })
  }
}

function createExtensionMock(id: string, extensionPointId: string) {
  return mock<CustomComponentExtension>({
    id,
    type: 'customComponent',
    extensionPointIds: [extensionPointId],
    content: () => [
      h('p', {
        innerHTML: `hello from ${id}`,
        'data-testid': 'custom-component-target'
      })
    ]
  })
}
