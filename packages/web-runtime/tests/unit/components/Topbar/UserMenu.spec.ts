import UserMenu from '../../../../src/components/Topbar/UserMenu.vue'
import { flushPromises } from '@vue/test-utils'
import {
  defaultComponentMocks,
  defaultPlugins,
  RouteLocation,
  shallowMount
} from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { SpaceResource } from '@opencloud-eu/web-client'
import { Quota } from '@opencloud-eu/web-client/graph/generated'
import {
  ActionExtension,
  ActionMenuItem,
  AuthServiceInterface,
  useExtensionRegistry,
  useSpacesStore,
  WebThemeType
} from '@opencloud-eu/web-pkg'
import { OcButton, OcDrop } from '@opencloud-eu/design-system/components'

const totalQuota = 1000
const basicQuota = 300
const warningQuota = 810
const dangerQuota = 910

const noEmail = ''
const email = 'test@test.de'

describe('User Menu component', () => {
  describe('when user is not logged in', () => {
    it('renders a navigation with login button', () => {
      const wrapper = getMountedWrapper({}, noEmail, true)
      expect(wrapper.html()).toMatchSnapshot()
    })
  })
  describe('when quota and no email is set', () => {
    it('renders a navigation without email', () => {
      const wrapper = getMountedWrapper({ used: basicQuota, total: totalQuota }, noEmail)
      expect(wrapper.html()).toMatchSnapshot()
    })
  })
  describe('when no quota and email is set', () => {
    it('the user menu does not contain a quota', () => {
      const wrapper = getMountedWrapper(null, email)
      expect(wrapper.html()).toMatchSnapshot()
    })
  })
  describe('when no quota and no email is set', () => {
    it('the user menu does not contain a quota', () => {
      const wrapper = getMountedWrapper(null, noEmail)
      expect(wrapper.html()).toMatchSnapshot()
    })
  })
  describe('when quota is below 80%', () => {
    it('renders a primary quota progress bar', () => {
      const wrapper = getMountedWrapper(
        {
          used: basicQuota,
          total: totalQuota
        },
        email
      )
      expect(wrapper.html()).toMatchSnapshot()
    })
  })
  describe('when quota is above 80% and below 90%', () => {
    it('renders a warning quota progress bar', () => {
      const wrapper = getMountedWrapper(
        {
          used: warningQuota,
          total: totalQuota
        },
        email
      )
      expect(wrapper.html()).toMatchSnapshot()
    })
  })
  describe('when quota is above 90%', () => {
    it('renders a danger quota progress bar', () => {
      const wrapper = getMountedWrapper(
        {
          used: dangerQuota,
          total: totalQuota
        },
        email
      )
      expect(wrapper.html()).toMatchSnapshot()
    })
  })
  describe('when quota is unlimited', () => {
    it('renders no percentag of total and no progress bar', () => {
      const wrapper = getMountedWrapper(
        {
          used: basicQuota,
          total: 0
        },
        email
      )
      expect(wrapper.html()).toMatchSnapshot()
    })
  })
  describe('when quota is not defined', () => {
    it('renders no percentag of total and no progress bar', () => {
      const wrapper = getMountedWrapper(
        {
          used: dangerQuota,
          total: 0
        },
        email
      )
      expect(wrapper.html()).toMatchSnapshot()
    })
  })
  describe('footer urls', () => {
    it('should renders footer section if urls are defined', () => {
      const wrapper = getMountedWrapper(
        {
          used: dangerQuota,
          total: totalQuota
        },
        email,
        false,
        true
      )
      const element = wrapper.find('.imprint-footer')
      expect(element.exists()).toBeTruthy()
      const output = element.html()
      expect(output).toContain('https://imprint.url')
      expect(output).toContain('https://privacy.url')
      expect(output).toContain('https://accessibility.url')
    })
  })
  describe('account settings route', () => {
    it('should link to account-information when user is logged in', () => {
      const wrapper = getMountedWrapper({}, email)
      const button = wrapper.findComponent<typeof OcButton>('#oc-topbar-account-manage')

      expect((button.props('to') as RouteLocation).name).toEqual('account-information')
    })
    it('should link to account-preferences when user is not logged in', () => {
      const wrapper = getMountedWrapper({}, noEmail, true)
      const button = wrapper.findComponent<typeof OcButton>('#oc-topbar-account-manage')

      expect((button.props('to') as RouteLocation).name).toEqual('account-preferences')
      expect((button.props('to') as RouteLocation).query.contextRouteName).toEqual(
        'files-public-link'
      )
    })
    it('should pass the public link token to account-preferences when user is not logged in', () => {
      const wrapper = getMountedWrapper({}, noEmail, true)
      const button = wrapper.findComponent<typeof OcButton>('#oc-topbar-account-manage')

      expect((button.props('to') as RouteLocation).query.contextRouteParams).toEqual({
        driveAliasAndItem: 'public/token'
      })
    })
    it('should not pass any context to account-information when user is logged in', () => {
      const wrapper = getMountedWrapper({}, email)
      const button = wrapper.findComponent<typeof OcButton>('#oc-topbar-account-manage')

      expect((button.props('to') as RouteLocation).query).toEqual({})
    })
  })
  describe('menu actions', () => {
    const extensions = [
      { action: { name: 'visible', isVisible: () => true } },
      { action: { name: 'hidden', isVisible: () => false } }
    ] as ActionExtension[]

    it('shows the visible actions of the user menu extension point', () => {
      const { wrapper } = getWrapper({}, email, false, false, false, extensions)
      const items = wrapper.findAllComponents(ActionMenuItem)

      expect(items.map((item) => item.props('action').name)).toEqual(['visible'])
      expect(useExtensionRegistry().requestExtensions).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'app.runtime.header.user-menu' })
      )
    })
    it('shows no actions when no user is logged in', () => {
      const { wrapper } = getWrapper({}, noEmail, true, false, false, extensions)

      expect(wrapper.findComponent(ActionMenuItem).exists()).toBeFalsy()
    })
  })
  describe('guest context', () => {
    it('shows a guest label instead of the login button', () => {
      const wrapper = getMountedWrapper({}, noEmail, true, false, true)

      expect(wrapper.find('#oc-topbar-account-guest').exists()).toBeTruthy()
      expect(wrapper.find('#oc-topbar-account-login').exists()).toBeFalsy()
    })
    it('shows the guest email below the guest label and derives avatar initials from it', () => {
      const wrapper = getMountedWrapper({}, 'alex.ackermann@example.org', true, false, true)
      const guest = wrapper.find('#oc-topbar-account-guest')

      expect(guest.find('span.block').text()).toBe('Guest')
      expect(guest.find('span.text-sm').text()).toBe('alex.ackermann@example.org')
      expect(guest.find('.avatar-initials').attributes('data-initials')).toBe('AA')
      expect(
        wrapper.find('.oc-topbar-guest-avatar .avatar-initials').attributes('data-initials')
      ).toBe('AA')
      expect(wrapper.find('#oc-topbar-account-login').exists()).toBeFalsy()
    })
    it('falls back to the guest label and user icon without an email', () => {
      const wrapper = getMountedWrapper({}, noEmail, true, false, true)

      expect(wrapper.find('#oc-topbar-account-guest').text()).toBe('Guest')
      expect(wrapper.find('#oc-topbar-account-guest .text-sm').exists()).toBeFalsy()
      expect(wrapper.find('.oc-topbar-guest-avatar').exists()).toBeFalsy()
    })
    it('logs the guest out via the logout button', async () => {
      const { wrapper, mocks } = getWrapper({}, noEmail, true, false, true)

      await wrapper.findComponent<typeof OcButton>('#oc-topbar-account-logout').trigger('click')

      expect(mocks.$authService.logoutGuest).toHaveBeenCalled()
      expect(mocks.$authService.logoutUser).not.toHaveBeenCalled()
    })
    it('links to account-preferences in the guest context', () => {
      const wrapper = getMountedWrapper({}, noEmail, true, false, true)
      const button = wrapper.findComponent<typeof OcButton>('#oc-topbar-account-manage')

      expect((button.props('to') as RouteLocation).name).toEqual('account-preferences')
      expect((button.props('to') as RouteLocation).query.contextRouteName).toEqual(
        'files-guest-link'
      )
    })
  })
  describe('when the menu is opened', () => {
    it('reloads the quota of the personal space', async () => {
      const newQuota = { remaining: Number.MAX_SAFE_INTEGER, total: 0, used: 0 }
      const { wrapper, mocks } = getWrapper({ used: basicQuota, total: totalQuota }, email)
      mocks.$clientService.graphAuthenticated.drives.getDrive.mockResolvedValue(
        mock<SpaceResource>({ spaceQuota: newQuota })
      )

      wrapper.findComponent(OcDrop).vm.$emit('showDrop')
      await flushPromises()

      expect(mocks.$clientService.graphAuthenticated.drives.getDrive).toHaveBeenCalledWith(
        'personal-space-id'
      )
      const spacesStore = useSpacesStore()
      expect(spacesStore.updateSpaceField).toHaveBeenCalledWith({
        id: 'personal-space-id',
        field: 'spaceQuota',
        value: newQuota
      })
    })
    it('ignores a response that arrives after the one of a later opening', async () => {
      const olderQuota = { remaining: 700, total: totalQuota, used: basicQuota }
      const newerQuota = { remaining: Number.MAX_SAFE_INTEGER, total: 0, used: 0 }
      const { wrapper, mocks } = getWrapper({ used: basicQuota, total: totalQuota }, email)
      let resolveOlder: (space: SpaceResource) => void
      mocks.$clientService.graphAuthenticated.drives.getDrive
        .mockReturnValueOnce(new Promise((resolve) => (resolveOlder = resolve)))
        .mockResolvedValueOnce(mock<SpaceResource>({ spaceQuota: newerQuota }))

      wrapper.findComponent(OcDrop).vm.$emit('showDrop')
      wrapper.findComponent(OcDrop).vm.$emit('showDrop')
      await flushPromises()
      resolveOlder(mock<SpaceResource>({ spaceQuota: olderQuota }))
      await flushPromises()

      const spacesStore = useSpacesStore()
      expect(spacesStore.updateSpaceField).toHaveBeenCalledTimes(1)
      expect(spacesStore.updateSpaceField).toHaveBeenCalledWith({
        id: 'personal-space-id',
        field: 'spaceQuota',
        value: newerQuota
      })
    })
  })
})

const getMountedWrapper = (...args: Parameters<typeof getWrapper>) => getWrapper(...args).wrapper

const getWrapper = (
  quota: Quota,
  userEmail: string,
  noUser = false,
  areThemeUrlsSet = false,
  isGuest = false,
  menuExtensions: ActionExtension[] = []
) => {
  const mocks = {
    ...defaultComponentMocks({
      currentRoute: mock<RouteLocation>({ path: '/files', fullPath: '/files' })
    }),
    $authService: mock<AuthServiceInterface>()
  }

  const plugins = defaultPlugins({
    piniaOptions: {
      themeState: {
        currentTheme: {
          urls: {
            privacy: areThemeUrlsSet ? 'https://privacy.url.theme' : '',
            imprint: areThemeUrlsSet ? 'https://imprint.url.theme' : '',
            accessibility: areThemeUrlsSet ? 'https://accessibility.url.theme' : ''
          }
        } as WebThemeType
      },
      userState: {
        user: noUser
          ? null
          : {
              id: '1',
              onPremisesSamAccountName: 'einstein',
              displayName: 'Albert Einstein',
              mail: userEmail || ''
            }
      },
      spacesState: {
        spaces: [
          mock<SpaceResource>({
            id: 'personal-space-id',
            spaceQuota: quota,
            isOwner: () => true,
            driveType: 'personal'
          })
        ]
      },
      authState: {
        userContextReady: !noUser,
        publicLinkContextReady: noUser && !isGuest,
        publicLinkToken: noUser && !isGuest ? 'token' : null,
        guestContextReady: isGuest,
        guestEmail: isGuest ? userEmail : null
      }
    }
  })

  vi.mocked(useExtensionRegistry().requestExtensions).mockReturnValue(menuExtensions)

  const wrapper = shallowMount(UserMenu, {
    global: {
      provide: mocks,
      renderStubDefaultSlot: true,
      plugins,
      stubs: {
        OcAvatar: false,
        UserAvatar: false
      },
      mocks
    }
  })

  return { wrapper, mocks }
}
