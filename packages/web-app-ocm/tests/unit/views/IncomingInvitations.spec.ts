import { mockDeep } from 'vitest-mock-extended'
import {
  defaultComponentMocks,
  defaultPlugins,
  mockAxiosResolve,
  shallowMount
} from '@opencloud-eu/web-test-helpers'
import { ClientService } from '@opencloud-eu/web-pkg'
import { OcTextInput } from '@opencloud-eu/design-system/components'
import { flushPromises } from '@vue/test-utils'
import IncomingInvitations from '../../../src/views/IncomingInvitations.vue'
import { useInviteTokensStore } from '../../../src/composables/piniaStores/inviteTokens'

describe('IncomingInvitations view', () => {
  it('accepts the invitation on form submit', async () => {
    const { wrapper, mocks } = getWrapper()
    await enterToken(wrapper, 'token@example.org')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(mocks.$clientService.httpAuthenticated.post).toHaveBeenCalledWith(
      '/sciencemesh/accept-invite',
      { token: 'token', providerDomain: 'example.org' }
    )
  })

  it('does not accept on form submit without a valid token', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { wrapper, mocks } = getWrapper()
    await enterToken(wrapper, 'invalid')

    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(mocks.$clientService.httpAuthenticated.post).not.toHaveBeenCalled()
  })

  describe('own invitation token', () => {
    it('does not accept the token and shows a hint', async () => {
      const { wrapper, mocks } = getWrapper({ ownTokens: ['token'] })
      await enterToken(wrapper, 'token@example.org')

      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(mocks.$clientService.httpAuthenticated.post).not.toHaveBeenCalled()
      expect(wrapper.find('.text-role-error').exists()).toBeTruthy()
      expect(wrapper.find('oc-button-stub').attributes('disabled')).toBe('true')
    })

    it('accepts a token that is not one of the own tokens', async () => {
      const { wrapper, mocks } = getWrapper({ ownTokens: ['other'] })
      await enterToken(wrapper, 'token@example.org')

      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(mocks.$clientService.httpAuthenticated.post).toHaveBeenCalled()
      expect(wrapper.find('.text-role-error').exists()).toBeFalsy()
    })
  })
})

async function enterToken(wrapper: ReturnType<typeof getWrapper>['wrapper'], value: string) {
  wrapper.findComponent(OcTextInput).vm.$emit('update:modelValue', value)
  await wrapper.vm.$nextTick()
}

function getWrapper({ ownTokens = [] }: { ownTokens?: string[] } = {}) {
  const clientService = mockDeep<ClientService>()
  clientService.httpAuthenticated.post.mockResolvedValue(mockAxiosResolve({}))
  const mocks = { ...defaultComponentMocks(), $clientService: clientService }
  const plugins = defaultPlugins({ piniaOptions: { stubActions: false } })

  const wrapper = shallowMount(IncomingInvitations, {
    global: {
      mocks,
      provide: mocks,
      plugins
    }
  })
  useInviteTokensStore().setTokens(ownTokens.map((token) => ({ id: token, token })))

  return { mocks, wrapper }
}
