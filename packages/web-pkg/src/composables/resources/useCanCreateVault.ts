import { isPersonalSpaceResource, SpaceResource } from '@opencloud-eu/web-client'
import { useAbility } from '../ability'
import { useUserStore } from '../piniaStores'

/**
 * Whether the user may create end-to-end encrypted vaults. The server cannot scan their
 * content, so the role of the user decides: `create-all` allows vaults in every space, `create`
 * only in the user's own personal space. All default roles hold `create-all`, admins can take it
 * away with custom roles.
 */
export function useCanCreateVault() {
  const { can } = useAbility()
  const userStore = useUserStore()

  /** Whether the user may create a new vault space. */
  function canCreateVaultSpace(): boolean {
    return can('create-all', 'Vault')
  }

  /** Whether the user may create a vault folder in the given space. */
  function canCreateVaultFolder(space: SpaceResource): boolean {
    if (can('create-all', 'Vault')) {
      return true
    }
    return can('create', 'Vault') && isPersonalSpaceResource(space) && space.isOwner(userStore.user)
  }

  return { canCreateVaultSpace, canCreateVaultFolder }
}
