import type { SpaceResource } from '@opencloud-eu/web-client'
import type { Language } from 'vue3-gettext'

/**
 * Name of a space for user-facing texts, the personal space is shown as "Personal".
 */
export function getSpaceDisplayName(
  space: Pick<SpaceResource, 'driveType' | 'name'>,
  $gettext: Language['$gettext']
): string {
  return space.driveType === 'personal' ? $gettext('Personal') : space.name
}
