import { mockDeep } from 'vitest-mock-extended'
import {
  defaultComponentMocks,
  defaultPlugins,
  mockAxiosResolve,
  shallowMount
} from '@opencloud-eu/web-test-helpers'
import { ClientService } from '@opencloud-eu/web-pkg'
import { flushPromises } from '@vue/test-utils'
import { defineComponent } from 'vue'
import InvitationAcceptanceModal from '../../../src/views/InvitationAcceptanceModal.vue'
import { useInviteTokensStore } from '../../../src/composables/piniaStores/inviteTokens'

const OcModalStub = defineComponent({
  name: 'OcModal',
  props: { buttonConfirmDisabled: { type: Boolean, default: false } },
  emits: ['confirm', 'cancel'],
  template: '<div class="oc-modal-stub"><slot name="content" /></div>'
})

describe('InvitationAcceptanceModal view', () => {
  it('disables accepting an own invitation token and shows a hint', async () => {
    const { wrapper } = getWrapper({ token: 'token', ownTokens: ['token'] })
    await flushPromises()

    expect(wrapper.findComponent(OcModalStub).props('buttonConfirmDisabled')).toBe(true)
    expect(wrapper.find('.text-role-error').exists()).toBeTruthy()
  })

  it('accepts a token that is not one of the own tokens', async () => {
    const { wrapper, mocks } = getWrapper({ token: 'token', ownTokens: ['other'] })
    await flushPromises()

    expect(wrapper.findComponent(OcModalStub).props('buttonConfirmDisabled')).toBe(false)
    expect(wrapper.find('.text-role-error').exists()).toBeFalsy()

    wrapper.findComponent(OcModalStub).vm.$emit('confirm')
    await flushPromises()

    expect(mocks.$clientService.httpAuthenticated.post).toHaveBeenCalledWith(
      '/sciencemesh/accept-invite',
      { token: 'token', providerDomain: 'example.org' }
    )
  })
})

function getWrapper({ token, ownTokens }: { token: string; ownTokens: string[] }) {
  const clientService = mockDeep<ClientService>()
  clientService.httpAuthenticated.post.mockResolvedValue(mockAxiosResolve({}))
  const mocks = { ...defaultComponentMocks(), $clientService: clientService }

  const wrapper = shallowMount(InvitationAcceptanceModal, {
    props: { showModal: true, token, provider: 'example.org' },
    global: {
      mocks,
      provide: mocks,
      plugins: defaultPlugins({ piniaOptions: { stubActions: false } }),
      stubs: { OcModal: OcModalStub }
    }
  })
  useInviteTokensStore().setTokens(ownTokens.map((t) => ({ id: t, token: t })))

  return { mocks, wrapper }
}
