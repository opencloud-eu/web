import AccountPreferences from '../../../../src/pages/account/accountPreferences.vue'
import {
  defaultComponentMocks,
  defaultPlugins,
  mockAxiosReject,
  mockAxiosResolve,
  mount
} from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { useMessages, useModals, useResourcesStore } from '@opencloud-eu/web-pkg'
import {
  LanguageOption,
  SettingsBundle,
  SettingsBundlesListSchema,
  SettingsValue
} from '../../../../src/helpers/settings'
import { User } from '@opencloud-eu/web-client/graph/generated'
import { VueWrapper, flushPromises } from '@vue/test-utils'
import { AxiosResponse } from 'axios'
import { SpaceResource } from '@opencloud-eu/web-client'
import { Capabilities } from '@opencloud-eu/web-client/ocs'
import { computed } from 'vue'
import { OcSelect } from '@opencloud-eu/design-system/components'
import { useNotificationsSettings } from '../../../../src/composables/notificationsSettings'

vi.mock('../../../../src/composables/notificationsSettings', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../../../src/composables/notificationsSettings')>()
  return { ...original, useNotificationsSettings: vi.fn(original.useNotificationsSettings) }
})

const $route = {
  meta: {
    title: 'Some Title'
  }
}

const selectors = {
  editPasswordButton: '[data-testid="account-page-edit-password-btn"]'
}

describe('account preferences page', () => {
  describe('Preferences section', () => {
    describe('change password button', () => {
      it('should be displayed if not disabled via capability', async () => {
        const { wrapper } = getWrapper({
          capabilities: { graph: { users: { change_password_self_disabled: false } } }
        })
        await blockLoadingState(wrapper)

        const editPasswordButton = wrapper.find(selectors.editPasswordButton)
        expect(editPasswordButton.exists()).toBeTruthy()
      })
      it('should not be displayed if disabled via capability', async () => {
        const { wrapper } = getWrapper({
          capabilities: { graph: { users: { change_password_self_disabled: true } } }
        })
        await blockLoadingState(wrapper)

        const editPasswordButton = wrapper.find(selectors.editPasswordButton)
        expect(editPasswordButton.exists()).toBeFalsy()
      })
      it('opens the modal with the current password input focused', async () => {
        const { wrapper } = getWrapper({
          capabilities: { graph: { users: { change_password_self_disabled: false } } }
        })
        await blockLoadingState(wrapper)

        await wrapper.find(selectors.editPasswordButton).trigger('click')
        const { dispatchModal } = useModals()
        expect(dispatchModal).toHaveBeenCalledWith(
          expect.objectContaining({ focusTrapInitial: '#edit-password-current-input' })
        )
      })
    })
  })

  describe('Notifications section', () => {
    it('names the checkboxes and the interval select after the event of their row', async () => {
      vi.mocked(useNotificationsSettings).mockReturnValueOnce({
        options: computed(() => [
          mock<SettingsBundle['settings'][0]>({
            id: 'share-created',
            name: 'share-created',
            displayName: 'Share Received',
            multiChoiceCollectionValue: {
              options: [{ key: 'in-app', displayValue: 'In-App', value: { boolValue: {} } }]
            }
          })
        ]),
        values: computed(() => ({ 'share-created': { 'in-app': true } })),
        emailOptions: computed(() => [
          mock<SettingsBundle['settings'][0]>({
            id: 'interval',
            name: 'interval',
            displayName: 'Email sending interval',
            singleChoiceValue: {
              options: [{ value: { stringValue: 'daily' }, displayValue: 'Daily' }]
            }
          })
        ])
      })
      const { wrapper } = getWrapper({
        capabilities: { notifications: { configurable: true } } as any
      })
      await blockLoadingState(wrapper)

      const checkbox = wrapper.find('.checkbox-cell-wrapper input')
      expect(checkbox.attributes('aria-label')).toBe('Share Received: In-App')
      const select = wrapper.findAll('.vs__dropdown-toggle').at(-1)
      expect(select.attributes('aria-label')).toContain('Email sending interval')
    })

    it('gives the interval select the option that is set as its value', async () => {
      const options = [
        { value: { stringValue: 'instant' }, displayValue: 'Instant' },
        { value: { stringValue: 'daily' }, displayValue: 'Daily' }
      ]
      vi.mocked(useNotificationsSettings).mockReturnValueOnce({
        options: computed((): SettingsBundle['settings'] => []),
        values: computed(() => ({})),
        emailOptions: computed(() => [
          mock<SettingsBundle['settings'][0]>({
            id: 'interval',
            name: 'interval',
            displayName: 'Email sending interval',
            singleChoiceValue: { options }
          })
        ])
      })
      const { wrapper } = getWrapper({
        capabilities: { notifications: { configurable: true } } as any,
        values: [
          { identifier: { setting: 'interval' }, value: { stringValue: 'daily' } }
        ] as SettingsValue[]
      })
      await blockLoadingState(wrapper)

      const select = wrapper.findAllGenericComponents(OcSelect).at(-1)
      expect(select.props('modelValue')).toEqual(options[1])
      // one of the options themselves, so the list marks it as the selected one
      expect(select.props('options')).toContain(select.props('modelValue'))
    })

    it('restores a checkbox to its saved value when saving fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      vi.mocked(useNotificationsSettings).mockReturnValueOnce({
        options: computed(() => [
          mock<SettingsBundle['settings'][0]>({
            id: 'share-created',
            name: 'share-created',
            displayName: 'Share Received',
            multiChoiceCollectionValue: {
              options: [{ key: 'in-app', displayValue: 'In-App', value: { boolValue: {} } }]
            }
          })
        ]),
        values: computed(() => ({ 'share-created': { 'in-app': true } })),
        emailOptions: computed<SettingsBundle['settings']>(() => [])
      })
      const { wrapper, mocks } = getWrapper({
        capabilities: { notifications: { configurable: true } } as any
      })
      await blockLoadingState(wrapper)

      mocks.$clientService.httpAuthenticated.post.mockImplementation(() => mockAxiosReject('err'))
      const checkbox = wrapper.find<HTMLInputElement>('.checkbox-cell-wrapper input')
      await checkbox.setValue(false)
      await flushPromises()

      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalled()
      expect(checkbox.element.checked).toBe(true)
    })
  })

  describe('Method "updateDisableEmailNotifications', () => {
    it('should show a message on success', async () => {
      const { wrapper, mocks } = getWrapper()
      await blockLoadingState(wrapper)

      mocks.$clientService.httpAuthenticated.post.mockResolvedValueOnce(
        mockAxiosResolve({ value: { id: 'settings-language' } })
      )
      await (wrapper.vm as any).updateDisableEmailNotifications(true)
      const { showMessage } = useMessages()
      expect(showMessage).toHaveBeenCalled()
    })
    it('should show a message on error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { wrapper, mocks } = getWrapper()
      await blockLoadingState(wrapper)

      mocks.$clientService.httpAuthenticated.post.mockImplementation(() => mockAxiosReject('err'))
      await (wrapper.vm as any).updateDisableEmailNotifications(true)
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalled()
    })
    it('restores the checkbox to its saved value on error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { wrapper, mocks } = getWrapper({
        capabilities: { notifications: { configurable: false } } as any
      })
      await blockLoadingState(wrapper)

      mocks.$clientService.httpAuthenticated.post.mockImplementation(() => mockAxiosReject('err'))
      const checkbox = wrapper.find<HTMLInputElement>(
        '[data-testid="account-page-notification-mails-checkbox"] input'
      )
      expect(checkbox.element.checked).toBe(true)
      await checkbox.setValue(false)
      await flushPromises()

      expect(checkbox.element.checked).toBe(true)
    })
    describe('when the checkbox is clicked twice before the first save is done', () => {
      async function clickTwice() {
        const { wrapper, mocks } = getWrapper({
          capabilities: { notifications: { configurable: false } } as any
        })
        await blockLoadingState(wrapper)

        const saves: { resolve: (value: AxiosResponse) => void; reject: (e: Error) => void }[] = []
        mocks.$clientService.httpAuthenticated.post.mockImplementation(
          () => new Promise((resolve, reject) => saves.push({ resolve, reject }))
        )
        const checkbox = wrapper.find<HTMLInputElement>(
          '[data-testid="account-page-notification-mails-checkbox"] input'
        )
        await checkbox.setValue(false)
        await checkbox.setValue(true)
        return { checkbox, saves }
      }

      it('shows the saved value when both saves fail', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const { checkbox, saves } = await clickTwice()

        saves[0].reject(new Error())
        await flushPromises()
        saves[1].reject(new Error())
        await flushPromises()

        expect(checkbox.element.checked).toBe(true)
      })
      it('keeps the second value while its save is pending', async () => {
        const { checkbox, saves } = await clickTwice()

        saves[0].resolve({ data: { value: { value: { id: 'value-id' } } } } as AxiosResponse)
        await flushPromises()

        expect(checkbox.element.checked).toBe(true)
      })
    })
  })

  describe('Method "updateSelectedLanguage', () => {
    it('should show a message on success', async () => {
      const { wrapper, mocks } = getWrapper({})
      await blockLoadingState(wrapper)

      mocks.$clientService.graphAuthenticated.users.editMe.mockResolvedValueOnce(undefined)
      await (wrapper.vm as any).updateSelectedLanguage({ value: 'en' } as LanguageOption)
      const { showMessage } = useMessages()
      expect(showMessage).toHaveBeenCalled()
    })
    it('should show a message on error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { wrapper, mocks } = getWrapper({})
      await blockLoadingState(wrapper)

      mocks.$clientService.graphAuthenticated.users.editMe.mockRejectedValue(new Error())
      await (wrapper.vm as any).updateSelectedLanguage({ value: 'en' } as LanguageOption)
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalled()
    })

    it('should refetch settings bundles', async () => {
      const { wrapper, mocks } = getWrapper({})
      await blockLoadingState(wrapper)

      mocks.$clientService.graphAuthenticated.users.editMe.mockResolvedValueOnce(undefined)
      await (wrapper.vm as any).updateSelectedLanguage({ value: 'en' } as LanguageOption)
      expect(mocks.$clientService.httpAuthenticated.post).toHaveBeenCalledWith(
        '/api/v0/settings/bundles-list',
        {},
        { signal: expect.any(AbortSignal), schema: SettingsBundlesListSchema }
      )
    })

    it('keeps the language select rendered while refetching settings bundles', async () => {
      const { wrapper, mocks } = getWrapper({})
      await blockLoadingState(wrapper)

      mocks.$clientService.graphAuthenticated.users.editMe.mockResolvedValueOnce(undefined)
      mocks.$clientService.httpAuthenticated.post.mockReturnValueOnce(new Promise(() => {}))
      await (wrapper.vm as any).updateSelectedLanguage({ value: 'en' } as LanguageOption)

      expect(mocks.$clientService.httpAuthenticated.post).toHaveBeenLastCalledWith(
        '/api/v0/settings/bundles-list',
        {},
        { signal: expect.any(AbortSignal), schema: SettingsBundlesListSchema }
      )
      expect(wrapper.find('[data-testid="language"]').exists()).toBe(true)
    })
  })

  describe('Method "updateViewOptionsWebDavDetails', () => {
    it('should show a message on success', async () => {
      const { wrapper } = getWrapper({})
      await blockLoadingState(wrapper)

      await (wrapper.vm as any).updateViewOptionsWebDavDetails(true)
      const { showMessage } = useMessages()
      expect(showMessage).toHaveBeenCalled()

      const { setAreWebDavDetailsShown } = useResourcesStore()
      expect(setAreWebDavDetailsShown).toHaveBeenCalled()
    })
  })

  describe('Method "updateMultiChoiceSettingsValue"', () => {
    it('should show a message on success', async () => {
      const { wrapper, mocks } = getWrapper({})
      await blockLoadingState(wrapper)

      mocks.$clientService.httpAuthenticated.post.mockResolvedValueOnce(
        mockAxiosResolve({
          value: { identifier: { setting: 'setting-id' }, value: { id: 'value-id' } }
        })
      )
      await (wrapper.vm as any).updateMultiChoiceSettingsValue('setting-id', 'setting-key', true)
      const { showMessage } = useMessages()
      expect(showMessage).toHaveBeenCalled()
    })

    it('should show a message on error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { wrapper, mocks } = getWrapper({})
      await blockLoadingState(wrapper)

      mocks.$clientService.httpAuthenticated.post.mockImplementation(() => mockAxiosReject('err'))
      await (wrapper.vm as any).updateMultiChoiceSettingsValue('setting-id', 'setting-key', true)
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalled()
    })
  })

  describe('Method "updateSingleChoiceValue"', () => {
    it('should show a message on success', async () => {
      const { wrapper, mocks } = getWrapper({})
      await blockLoadingState(wrapper)

      mocks.$clientService.httpAuthenticated.post.mockResolvedValueOnce(
        mockAxiosResolve({
          value: { identifier: { setting: 'setting-id' }, value: { id: 'value-id' } }
        })
      )
      await (wrapper.vm as any).updateSingleChoiceValue('setting-id', {
        displayValue: 'Daily',
        value: { stringValue: 'daily' }
      })
      const { showMessage } = useMessages()
      expect(showMessage).toHaveBeenCalled()
    })

    it('should show a message on error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)

      const { wrapper, mocks } = getWrapper({})
      await blockLoadingState(wrapper)

      mocks.$clientService.httpAuthenticated.post.mockImplementation(() => mockAxiosReject('err'))
      await (wrapper.vm as any).updateSingleChoiceValue('setting-id', {
        displayValue: 'Daily',
        value: { stringValue: 'daily' }
      })
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalled()
    })
  })
})

const blockLoadingState = async (wrapper: VueWrapper<any, any>) => {
  await wrapper.vm.loadAccountBundleTask.last
  await wrapper.vm.loadValuesListTask.last
  await wrapper.vm.loadGraphUserTask.last
}

function getWrapper({
  user = mock<User>({ memberOf: [] }),
  capabilities = {},
  spaces = [],
  isUserContext = true,
  values = [mock<SettingsValue>()]
}: {
  user?: User
  capabilities?: Partial<Capabilities['capabilities']>
  spaces?: SpaceResource[]
  isUserContext?: boolean
  values?: SettingsValue[]
} = {}) {
  const plugins = defaultPlugins({
    piniaOptions: {
      userState: { user },
      authState: {
        userContextReady: isUserContext
      },
      spacesState: { spaces },
      capabilityState: { capabilities }
    }
  })

  const mocks = {
    ...defaultComponentMocks(),
    $route
  }

  mocks.$clientService.httpAuthenticated.post.mockImplementation((url) => {
    let response = {}

    if (url.endsWith('bundles-list')) {
      response = { bundles: [{ id: 'bundle', name: 'bundle' }] }
    }
    if (url.endsWith('values-list')) {
      response = { values }
    }

    return Promise.resolve(mockAxiosResolve(response))
  })
  mocks.$clientService.graphAuthenticated.users.getMe.mockResolvedValue(mock<User>({ id: '1' }))

  return {
    mocks,
    wrapper: mount(AccountPreferences, {
      global: {
        plugins,
        mocks,
        provide: mocks
      }
    })
  }
}
