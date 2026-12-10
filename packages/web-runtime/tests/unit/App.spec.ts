import App from '../../src/App.vue'
import { useLayout } from '../../src/composables/layout'
import { CrashCode, crashCodes, useAppCrash } from '../../src/composables/crash'
import {
  defaultComponentMocks,
  defaultPlugins,
  RouteLocation,
  shallowMount
} from '@opencloud-eu/web-test-helpers'
import { eventBus, WebThemeType } from '@opencloud-eu/web-pkg'
import { mock } from 'vitest-mock-extended'
import { computed, nextTick, ref } from 'vue'
import { routeLocationKey } from 'vue-router'
import { createGettext } from 'vue3-gettext'

vi.mock('../../src/composables/layout')
vi.mock('../../src/composables/crash', async (importOriginal) => ({
  ...(await importOriginal()),
  useAppCrash: vi.fn()
}))

describe('App', () => {
  beforeEach(() => {
    document.title = ''
  })

  it('updates the route based document title on a language change without an announcement', async () => {
    const { wrapper, language } = getWrapper()
    eventBus.publish('runtime.router.path-chaged.after')
    await nextTick()
    expect(document.title).toBe('Einstellungen - OpenCloud')
    expect(wrapper.find('oc-hidden-announcer-stub').attributes('announcement')).toBe(
      'Navigated to Einstellungen'
    )

    language.current = 'en'
    await nextTick()
    expect(document.title).toBe('Preferences - OpenCloud')
    expect(wrapper.find('oc-hidden-announcer-stub').attributes('announcement')).toBe(
      'Navigated to Einstellungen'
    )

    wrapper.unmount()
  })

  it('does not overwrite a document title set by a view on a language change', async () => {
    const { wrapper, language } = getWrapper()
    eventBus.publish('runtime.router.path-chaged.after')
    eventBus.publish('runtime.documentTitle.changed', {
      shortDocumentTitle: 'file.txt - Preview',
      fullDocumentTitle: 'file.txt - Preview - OpenCloud'
    })
    await nextTick()

    language.current = 'en'
    await nextTick()
    expect(document.title).toBe('file.txt - Preview - OpenCloud')

    wrapper.unmount()
  })

  describe('crash screen', () => {
    let loader: HTMLElement
    let wrapper: ReturnType<typeof getWrapper>['wrapper']

    beforeEach(() => {
      loader = document.createElement('div')
      loader.id = 'splash-loading'
      document.body.appendChild(loader)
    })

    afterEach(() => {
      wrapper?.unmount()
      wrapper = undefined
      loader.remove()
    })

    it('is not shown without a crash', () => {
      wrapper = getWrapper().wrapper
      expect(wrapper.find('crash-screen-stub').exists()).toBe(false)
      expect(wrapper.find('modal-wrapper-stub').exists()).toBe(true)
    })

    it('replaces the layout and hides the splash loader on a crash', async () => {
      const result = getWrapper()
      wrapper = result.wrapper
      result.crashCode.value = crashCodes.userContextInit
      await nextTick()

      expect(wrapper.find('crash-screen-stub').attributes('code')).toBe(crashCodes.userContextInit)
      expect(wrapper.find('modal-wrapper-stub').exists()).toBe(false)
      expect(loader.classList.contains('splash-hide')).toBe(true)
    })
  })
})

function getWrapper() {
  const crashCode = ref<CrashCode>()
  vi.mocked(useAppCrash).mockReturnValue({ crashCode, crash: vi.fn() })

  vi.mocked(useLayout).mockReturnValue({
    layout: computed(() => ({ template: '<div />' })),
    layoutType: computed(() => 'application' as const)
  } as ReturnType<typeof useLayout>)

  const language = createGettext({
    translations: { de: { Preferences: 'Einstellungen' } },
    defaultLanguage: 'de',
    silent: true
  })
  const currentRoute = mock<RouteLocation>({
    name: 'account-preferences',
    path: '/account/preferences',
    meta: { title: 'Preferences' }
  })
  const mocks = defaultComponentMocks({ currentRoute })

  return {
    language,
    crashCode,
    wrapper: shallowMount(App, {
      global: {
        plugins: [
          ...defaultPlugins({
            gettext: false,
            piniaOptions: {
              themeState: { currentTheme: mock<WebThemeType>({ name: 'OpenCloud' }) }
            }
          }),
          language
        ],
        mocks,
        provide: { ...mocks, [routeLocationKey]: currentRoute }
      }
    })
  }
}
