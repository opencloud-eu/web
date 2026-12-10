import { shallowMount } from '@opencloud-eu/web-test-helpers'
import Tag from './OcTag.vue'

describe('OcTag', () => {
  it('uses correct component when type is specified', () => {
    const wrapper = shallowMount(Tag, {
      props: {
        type: 'button'
      }
    })

    expect(wrapper.element.tagName.toLowerCase()).toMatch('button')
    expect(wrapper.html()).toMatchSnapshot()
  })

  describe('colorIndex', () => {
    it('fills the tag with the tag color and its text color', () => {
      const wrapper = shallowMount(Tag, { props: { colorIndex: 2 } })

      expect(wrapper.attributes('style')).toContain('background-color: var(--oc-tag-color-2)')
      expect(wrapper.attributes('style')).toContain('color: var(--oc-tag-color-text)')
      expect(wrapper.classes()).not.toContain('bg-role-surface')
    })

    it('keeps the appearance if no tag color is given', () => {
      const wrapper = shallowMount(Tag, { props: { colorIndex: -1 } })

      expect(wrapper.attributes('style')).toBeUndefined()
      expect(wrapper.classes()).toContain('bg-role-surface')
    })
  })

  it('emits a click event', async () => {
    const wrapper = shallowMount(Tag, {
      props: {
        type: 'a'
      }
    })

    await wrapper.trigger('click')
    expect(wrapper.emitted().click).toBeTruthy()
  })
})
