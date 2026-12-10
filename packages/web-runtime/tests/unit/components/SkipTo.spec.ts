import SkipTo from '../../../src/components/SkipTo.vue'
import { shallowMount } from '@opencloud-eu/web-test-helpers'

const selectors = {
  skipButton: '.skip-button'
}

describe('SkipTo component', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('should render provided text in the slot', () => {
    const { wrapper } = getShallowWrapper()
    expect(wrapper.find(selectors.skipButton).text()).toEqual('Skip to main')
  })
  it('focuses the target element on click', async () => {
    const target = addTarget()
    const { wrapper } = getShallowWrapper()

    await wrapper.find(selectors.skipButton).trigger('click')

    expect(document.activeElement).toBe(target)
    expect(target.getAttribute('tabindex')).toBe('-1')
    expect(target.scrollIntoView).toHaveBeenCalled()
  })
  it('ignores a missing target and finds it once it is added or replaced', async () => {
    const errorHandler = vi.fn()
    window.addEventListener('error', errorHandler)
    const { wrapper } = getShallowWrapper()
    await wrapper.find(selectors.skipButton).trigger('click')
    window.removeEventListener('error', errorHandler)
    expect(errorHandler).not.toHaveBeenCalled()

    const target = addTarget()
    await wrapper.find(selectors.skipButton).trigger('click')
    expect(document.activeElement).toBe(target)

    target.remove()
    const newTarget = addTarget()
    await wrapper.find(selectors.skipButton).trigger('click')
    expect(document.activeElement).toBe(newTarget)
  })
})

function addTarget() {
  const el = document.createElement('main')
  el.id = 'web-content-main'
  el.scrollIntoView = vi.fn()
  document.body.appendChild(el)
  return el
}

function getShallowWrapper() {
  return {
    wrapper: shallowMount(SkipTo, {
      props: {
        target: 'web-content-main'
      },
      slots: {
        default: 'Skip to main'
      }
    })
  }
}
