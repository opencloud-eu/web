import type { Resource } from '@opencloud-eu/web-client'

/**
 * A resource is hidden if its name starts with a dot. Hidden resources are only shown
 * when the "show hidden files" view option is enabled.
 */
export function isHiddenResource(resource: Pick<Resource, 'name'>): boolean {
  return resource.name.startsWith('.')
}
