import { isPersonalSpaceResource, SpaceResource } from '@opencloud-eu/web-client'
import { useAbility } from '../ability'
import { useUserStore } from '../piniaStores'

/**
 * Whether the user may create end-to-end encrypted vaults. The server cannot scan their
 * content, so admins grant this per role: in every space with `create-all`, or only in the
 * user's own personal space with `create`.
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
