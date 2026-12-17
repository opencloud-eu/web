import { shallowMount } from '@opencloud-eu/web-test-helpers'
import Progress, { Props } from './OcProgress.vue'

describe('OcProgress', () => {
  it.each<{ size: Props['size']; expectedSize: string }>([
    { size: 'default', expectedSize: 'h-4' },
    { size: 'small', expectedSize: 'h-1' },
    { size: 'xsmall', expectedSize: 'h-0.5' }
  ])('sets correct classes for size %s', ({ size, expectedSize }) => {
    const wrapper = shallowMount(Progress, {
      props: {
        value: 3,
        max: 10,
        size
      }
    })

    expect(wrapper.attributes('class')).toContain(expectedSize)
    expect(wrapper.html()).toMatchSnapshot()
  })

  it('moves to a new value in the given time and with the given timing function', () => {
    const wrapper = shallowMount(Progress, {
      props: { value: 3, max: 10, transitionDuration: 100, transitionTimingFunction: 'linear' }
    })
    const bar = wrapper.get('.oc-progress > div')

    expect(bar.classes()).not.toContain('duration-500')
    expect(bar.attributes('style')).toContain('transition-duration: 100ms')
    expect(bar.attributes('style')).toContain('transition-timing-function: linear')
  })

  it('moves to a new value in 500ms when no time is given', () => {
    const wrapper = shallowMount(Progress, { props: { value: 3, max: 10 } })
    const bar = wrapper.get('.oc-progress > div')

    expect(bar.classes()).toContain('duration-500')
    expect(bar.attributes('style')).not.toContain('transition-duration')
    expect(bar.attributes('style')).not.toContain('transition-timing-function')
  })
})
