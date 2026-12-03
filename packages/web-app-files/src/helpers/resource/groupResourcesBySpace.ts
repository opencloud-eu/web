import { groupBy } from 'lodash-es'
import { Resource, SpaceResource } from '@opencloud-eu/web-client'

export function groupResourcesBySpace(
  resources: Resource[],
  getMatchingSpace: (resource: Resource) => SpaceResource
): { space: SpaceResource; resources: Resource[] }[] {
  const groups = groupBy(resources, (resource) => getMatchingSpace(resource).id)
  return Object.values(groups).map((resources) => ({
    space: getMatchingSpace(resources[0]),
    resources
  }))
}
