import LoginModal from '../../../../src/components/Users/LoginModal.vue'
import { defaultComponentMocks, defaultPlugins, shallowMount } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { User } from '@opencloud-eu/web-client/graph/generated'
import { Modal, useMessages } from '@opencloud-eu/web-pkg'
import { OcSelect } from '@opencloud-eu/design-system/components'
import { useUserSettingsStore } from '../../../../src/composables/stores/userSettings'

describe('LoginModal', () => {
  it('renders the input including two options', () => {
    const { wrapper } = getWrapper()
    const select = wrapper.findGenericComponent<typeof OcSelect>('oc-select-stub')
    expect(select.props('label')).toBe('Login')
    expect((select.props('options') as { label: string }[]).map(({ label }) => label)).toEqual([
      'Allowed',
      'Forbidden'
    ])
  })
  it.each([
    { accountEnabled: undefined, expected: true },
    { accountEnabled: false, expected: false }
  ])(
    'preselects login allowed=$expected if all users have accountEnabled $accountEnabled',
    async ({ accountEnabled, expected }) => {
      const users = [{ id: '2', accountEnabled } as User, { id: '3', accountEnabled } as User]
      const { wrapper, mocks } = getWrapper(users)
      const { editUser, getUser } = mocks.$clientService.graphAuthenticated.users
      editUser.mockResolvedValue(mock<User>({ id: '2' }))
      getUser.mockResolvedValue(mock<User>({ id: '2' }))
      await wrapper.vm.$nextTick()
      expect(wrapper.emitted('update:confirmDisabled').at(-1)).toEqual([false])

      await wrapper.vm.onConfirm()
      expect(editUser).toHaveBeenCalledWith('2', { accountEnabled: expected })
      expect(editUser).toHaveBeenCalledWith('3', { accountEnabled: expected })
    }
  )
  it('preselects nothing if users have a different login state', async () => {
    const { wrapper } = getWrapper([
      { id: '2', accountEnabled: true } as User,
      { id: '3', accountEnabled: false } as User
    ])
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('update:confirmDisabled').at(-1)).toEqual([true])
  })
  it('shows a warning when the current user is being selected', () => {
    const { wrapper } = getWrapper([mock<User>({ id: '1' })])
    expect(
      wrapper.findGenericComponent<typeof OcSelect>('oc-select-stub').props('descriptionMessage')
    ).toBeDefined()
  })
  describe('method "onConfirm"', () => {
    it('updates the login for all given users', async () => {
      const users = [mock<User>(), mock<User>()]
      const { wrapper, mocks } = getWrapper(users)
      mocks.$clientService.graphAuthenticated.users.editUser.mockResolvedValue(
        mock<User>({ id: 'e3515ffb-d264-4dfc-8506-6c239f6673b5' })
      )
      mocks.$clientService.graphAuthenticated.users.getUser.mockResolvedValue(
        mock<User>({ id: 'e3515ffb-d264-4dfc-8506-6c239f6673b5' })
      )

      await wrapper.vm.onConfirm()
      const { showMessage } = useMessages()
      expect(showMessage).toHaveBeenCalled()
      const { upsertUser } = useUserSettingsStore()
      expect(upsertUser).toHaveBeenCalledTimes(users.length)
      expect(mocks.$clientService.graphAuthenticated.users.editUser).toHaveBeenCalledTimes(
        users.length
      )
    })
    it('omits the currently logged in user', async () => {
      const users = [mock<User>({ id: '1' }), mock<User>()]
      const { wrapper, mocks } = getWrapper(users)
      mocks.$clientService.graphAuthenticated.users.editUser.mockResolvedValue(
        mock<User>({ id: 'e3515ffb-d264-4dfc-8506-6c239f6673b5' })
      )
      mocks.$clientService.graphAuthenticated.users.getUser.mockResolvedValue(
        mock<User>({ id: 'e3515ffb-d264-4dfc-8506-6c239f6673b5' })
      )

      await wrapper.vm.onConfirm()
      expect(mocks.$clientService.graphAuthenticated.users.editUser).toHaveBeenCalledTimes(1)
    })
    it('should show message on error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const users = [mock<User>(), mock<User>()]
      const { wrapper, mocks } = getWrapper(users)
      mocks.$clientService.graphAuthenticated.users.editUser.mockRejectedValue(new Error(''))
      mocks.$clientService.graphAuthenticated.users.getUser.mockRejectedValue(new Error(''))

      await wrapper.vm.onConfirm()
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalled()
    })
  })
})

function getWrapper(users = [mock<User>()]) {
  const mocks = defaultComponentMocks()

  return {
    mocks,
    wrapper: shallowMount(LoginModal, {
      props: {
        modal: mock<Modal>(),
        users
      },
      global: {
        provide: mocks,
        plugins: [...defaultPlugins()]
      }
    })
  }
}
