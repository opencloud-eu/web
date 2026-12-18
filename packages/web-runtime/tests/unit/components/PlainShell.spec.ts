import PlainShell from '../../../src/components/PlainShell.vue'
import { defaultPlugins, shallowMount } from '@opencloud-eu/web-test-helpers'
import { WebThemeType } from '@opencloud-eu/web-pkg'

describe('PlainShell component', () => {
  it('renders the content in a main landmark targeted by the skip link', () => {
    const { wrapper } = getWrapper()
    expect(wrapper.findAll('main')).toHaveLength(1)
    const main = wrapper.find('main')
    expect(main.attributes('id')).toBe('web-content-main')
    expect(main.find('h1').text()).toBe('Page title')
    expect(main.text()).toContain('Content')
  })
  it('renders the slogan in a footer landmark outside of main', () => {
    const { wrapper } = getWrapper('Slogan')
    const footer = wrapper.find('footer')
    expect(footer.text()).toBe('Slogan')
    expect(wrapper.find('main footer').exists()).toBe(false)
  })
  it('renders no footer without a slogan', () => {
    const { wrapper } = getWrapper()
    expect(wrapper.find('footer').exists()).toBe(false)
  })
})

function getWrapper(slogan?: string) {
  return {
    wrapper: shallowMount(PlainShell, {
      props: { title: 'Page title' },
      slots: { default: 'Content' },
      global: {
        plugins: [
          ...defaultPlugins({
            piniaOptions: { themeState: { currentTheme: { slogan } as WebThemeType } }
          })
        ]
      }
    })
  }
}
