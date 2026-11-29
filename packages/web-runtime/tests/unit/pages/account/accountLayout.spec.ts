import { Ref, ref, unref } from 'vue'
import { mock } from 'vitest-mock-extended'
import AccountLayout from '../../../../src/pages/account/accountLayout.vue'
import { AccountExtension, Extension, useExtensionRegistry } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useActiveLocation: vi.fn(() => ref(false))
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useRoute: () => ({ path: '/account/information', query: {} })
}))

describe('AccountLayout', () => {
  it('registers each nav item with its own id and unregisters them when it gets left', async () => {
    const { wrapper, registerExtensions, unregisterNavItems } = getWrapper([
      mock<AccountExtension>({ id: 'app-tokens', label: () => 'App Tokens' })
    ])
    await wrapper.vm.$nextTick()

    const navItems = unref(vi.mocked(registerExtensions).mock.calls[0][0] as Ref<Extension[]>)
    const ids = navItems.map(({ id }) => id)
    expect(ids).toContain('com.github.opencloud-eu.web.account.navItems.extension.app-tokens')
    expect(new Set(ids).size).toBe(ids.length)

    expect(unregisterNavItems).not.toHaveBeenCalled()
    wrapper.unmount()
    expect(unregisterNavItems).toHaveBeenCalledOnce()
  })
})

function getWrapper(extensions: AccountExtension[]) {
  const plugins = defaultPlugins()
  const { requestExtensions, registerExtensions } = useExtensionRegistry()
  vi.mocked(requestExtensions).mockReturnValue(extensions)
  const unregisterNavItems = vi.fn()
  vi.mocked(registerExtensions).mockReturnValue(unregisterNavItems)
  const mocks = defaultComponentMocks()

  const wrapper = mount(AccountLayout, {
    global: { plugins, mocks, provide: mocks, stubs: { 'router-view': true } }
  })
  return { wrapper, registerExtensions, unregisterNavItems }
}
