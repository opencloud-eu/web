import { mock } from 'vitest-mock-extended'
import { getExtensionNavItems } from '../../../../src/composables/navItems'
import type { ExtensionRegistry, SidebarNavExtension } from '../../../../src/composables'
import type { AppNavigationItem } from '../../../../src/apps'

describe('getExtensionNavItems', () => {
  const userItem: AppNavigationItem = { name: 'user' }
  const guestItem: AppNavigationItem = { name: 'guest', authContext: 'guest' }

  function getExtensionRegistry() {
    const extensionRegistry = mock<ExtensionRegistry>()
    extensionRegistry.requestExtensions.mockReturnValue([
      { id: 'user-item', navItem: userItem } as SidebarNavExtension,
      { id: 'guest-item', navItem: guestItem } as SidebarNavExtension
    ])
    return extensionRegistry
  }

  it('returns user items by default', () => {
    const items = getExtensionNavItems({
      extensionRegistry: getExtensionRegistry(),
      appId: 'files'
    })
    expect(items).toEqual([{ ...userItem, id: 'user-item' }])
  })
  it('returns guest items for the guest context', () => {
    const items = getExtensionNavItems({
      extensionRegistry: getExtensionRegistry(),
      appId: 'files',
      authContext: 'guest'
    })
    expect(items).toEqual([{ ...guestItem, id: 'guest-item' }])
  })
})
