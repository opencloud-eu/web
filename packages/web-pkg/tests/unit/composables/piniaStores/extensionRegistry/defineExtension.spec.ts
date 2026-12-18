import { defineComponent, h } from 'vue'
import {
  CustomComponent,
  CustomComponentExtension,
  defineExtension,
  ExtensionPoint,
  ResourceIndicatorExtension
} from '../../../../../src'

type BarProps = { progress: number | null; active: boolean }
type BarSlots = { label?: (props: { percent: number }) => any }

const barExtensionPoint: ExtensionPoint<
  CustomComponentExtension<CustomComponent<BarProps, BarSlots>>
> = {
  id: 'bar-extension-point',
  extensionType: 'customComponent'
}

const untypedExtensionPoint: ExtensionPoint<CustomComponentExtension> = {
  id: 'untyped-extension-point',
  extensionType: 'customComponent'
}

const indicatorExtensionPoint: ExtensionPoint<ResourceIndicatorExtension> = {
  id: 'indicator-extension-point',
  extensionType: 'resourceIndicator'
}

const FittingBar = defineComponent({
  props: {
    progress: { type: Number, default: null },
    active: { type: Boolean, default: false }
  },
  setup: () => () => h('div')
})

const BarWithoutProps = defineComponent({ setup: () => () => h('div') })

const BarThatNeedsMore = defineComponent({
  props: {
    progress: { type: Number, default: null },
    active: { type: Boolean, default: false },
    color: { type: String, required: true }
  },
  setup: () => () => h('div')
})

const BarWithOtherProp = defineComponent({
  props: {
    progress: { type: String, required: true },
    active: { type: Boolean, default: false }
  },
  setup: () => () => h('div')
})

function FittingFunctionalBar(props: BarProps) {
  return props.active ? h('div', String(props.progress)) : null
}

const BarWithOtherSlot: CustomComponent<
  BarProps,
  { label?: (props: { text: string }) => any }
> = () => h('div')

describe('defineExtension', () => {
  it('takes the type from the extension point', () => {
    const getResourceIndicators = vi.fn()
    const extension = defineExtension(indicatorExtensionPoint, {
      id: 'indicator',
      getResourceIndicators
    })

    expect(extension).toEqual({
      id: 'indicator',
      type: 'resourceIndicator',
      extensionPointIds: ['indicator-extension-point'],
      getResourceIndicators
    })
  })

  it('returns the extension type of the extension point', () => {
    const indicator: ResourceIndicatorExtension = defineExtension(indicatorExtensionPoint, {
      id: 'indicator',
      getResourceIndicators: vi.fn()
    })
    const bar: CustomComponentExtension<CustomComponent<BarProps, BarSlots>> = defineExtension(
      barExtensionPoint,
      { id: 'bar', content: FittingBar }
    )
    // @ts-expect-error the extension point takes resource indicators
    const misfit: CustomComponentExtension = defineExtension(indicatorExtensionPoint, {
      id: 'indicator',
      getResourceIndicators: vi.fn()
    })

    expect([indicator.type, bar.type, misfit.type]).toEqual([
      'resourceIndicator',
      'customComponent',
      'resourceIndicator'
    ])
  })

  it('rejects an extension point whose extension type does not match its extensions in the type check', () => {
    const extensionPoint: ExtensionPoint<CustomComponentExtension> = {
      id: 'mismatched-extension-point',
      // @ts-expect-error the extension point takes custom components
      extensionType: 'action'
    }

    expect(extensionPoint.extensionType).toBe('action')
  })

  it('rejects an extension that does not fit the type of the extension point in the type check', () => {
    const extensions = [
      // @ts-expect-error a resource indicator extension needs `getResourceIndicators`
      defineExtension(indicatorExtensionPoint, { id: 'incomplete' }),
      // @ts-expect-error a resource indicator extension has no `content`
      defineExtension(indicatorExtensionPoint, { id: 'component', content: FittingBar })
    ]

    expect(extensions.length).toBe(2)
  })

  it('sets the type and the extension point of a custom component', () => {
    const extension = defineExtension(barExtensionPoint, {
      id: 'bar',
      content: FittingBar,
      userPreference: { optionLabel: 'Bar' }
    })

    expect(extension).toEqual({
      id: 'bar',
      type: 'customComponent',
      extensionPointIds: ['bar-extension-point'],
      content: FittingBar,
      userPreference: { optionLabel: 'Bar' }
    })
  })

  it('takes components that fit the extension point', () => {
    const extensions = [
      defineExtension(barExtensionPoint, { id: 'functional', content: FittingFunctionalBar }),
      defineExtension(barExtensionPoint, { id: 'without-props', content: BarWithoutProps }),
      defineExtension(barExtensionPoint, {
        id: 'own-props',
        content: BarThatNeedsMore,
        componentProps: () => ({ color: 'red' })
      })
    ]

    expect(extensions.map(({ id }) => id)).toEqual(['functional', 'without-props', 'own-props'])
  })

  it('takes any component for an extension point that does not describe its component', () => {
    const extension = defineExtension(untypedExtensionPoint, {
      id: 'anything',
      content: BarThatNeedsMore
    })

    expect(extension.extensionPointIds).toEqual(['untyped-extension-point'])
  })

  it('rejects components that do not fit the extension point in the type check', () => {
    const extensions = [
      // @ts-expect-error requires a prop the extension point does not hand over
      defineExtension(barExtensionPoint, { id: 'needs-more', content: BarThatNeedsMore }),
      // @ts-expect-error takes `progress` as a string
      defineExtension(barExtensionPoint, { id: 'other-prop', content: BarWithOtherProp }),
      // @ts-expect-error its `label` slot hands over other slot props
      defineExtension(barExtensionPoint, { id: 'other-slot', content: BarWithOtherSlot })
    ]

    expect(extensions.length).toBe(3)
  })
})
