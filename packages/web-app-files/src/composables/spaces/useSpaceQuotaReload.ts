import { useClientService, useSpacesStore } from '@opencloud-eu/web-pkg'

/** reloads the quota of a space after its content changed, e.g. after a delete or a restore */
export function useSpaceQuotaReload() {
  const clientService = useClientService()
  const spacesStore = useSpacesStore()

  /** never rejects, the quota only shows how full the space is, a failure just gets logged */
  async function reloadSpaceQuota(spaceId: string) {
    try {
      const updatedSpace = await clientService.graphAuthenticated.drives.getDrive(spaceId)
      spacesStore.updateSpaceField({
        id: updatedSpace.id,
        field: 'spaceQuota',
        value: updatedSpace.spaceQuota
      })
    } catch (error) {
      console.error(error)
    }
  }

  return { reloadSpaceQuota }
}
