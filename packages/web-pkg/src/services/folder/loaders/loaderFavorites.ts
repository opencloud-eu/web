import { FolderLoader, FolderLoaderTask, TaskContext } from '../folderService'
import { Router } from 'vue-router'
import { useTask } from 'vue-concurrency'
import { isLocationCommonActive } from '../../../router'
import { unref } from 'vue'
import { Resource } from '@opencloud-eu/web-client'
import { getVaultClaim, markVaultStatus } from '../../../helpers/vault'
import { getProjectSpaceOfRootItem } from '../../../helpers/spaces'
import { escapeKqlValue } from '../../../helpers/searchFilters'
import { queryItemAsString } from '../../../composables/appDefaults'
import { LocationQuery } from '../../../composables/router'

export class FolderLoaderFavorites implements FolderLoader {
  public isEnabled(): boolean {
    return true
  }

  public isActive(router: Router): boolean {
    const currentRoute = unref(router.currentRoute)
    return (
      isLocationCommonActive(router, 'files-common-favorites') ||
      currentRoute?.query?.contextRouteName === 'files-common-favorites'
    )
  }

  public getTask(context: TaskContext): FolderLoaderTask {
    const { resourcesStore, clientService, spacesStore, extensionRegistry, router } = context

    const findSpaceById = (storageId: string) => spacesStore.spaces.find((s) => s.id === storageId)

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    return useTask(function* (signal1, signal2) {
      resourcesStore.clearResourceList()
      resourcesStore.setAncestorMetaData({})

      const currentRoute = unref(router.currentRoute)
      // when opened from the favorites list (e.g. in the preview), the list's filters are in the context route query
      const isContextRoute = currentRoute.query?.contextRouteName === 'files-common-favorites'
      const filterQuery = (
        isContextRoute ? currentRoute.query.contextRouteQuery || {} : currentRoute.query
      ) as LocationQuery
      const query: string[] = []

      const lastModified = queryItemAsString(filterQuery.q_lastModified)
      if (lastModified) {
        query.push(`mtime:${lastModified}`)
      }

      const mediaType = queryItemAsString(filterQuery.q_mediaType)
      if (mediaType) {
        const mediatypes = mediaType.split('+').map((t) => `"${t}"`)
        query.push(`mediatype:(${mediatypes.join(' OR ')})`)
      }

      const tags = queryItemAsString(filterQuery.q_tags)
      if (tags) {
        const tagList = tags.split('+').map((t) => `"${escapeKqlValue(t)}"`)
        query.push(`tag:(${tagList.join(' OR ')})`)
      }

      query.push('is:favorite')

      const searchQuery = query.join(' AND ')

      const { resources } = yield clientService.graphAuthenticated.search.searchResources(
        searchQuery,
        { limit: 'all' },
        { signal: signal1 }
      )

      // Favorites lists results from the graph search, and the vault-aware webdav
      // client does NOT wrap it - so these resources arrive raw, without the
      // decrypt + isInVault flag a normal folder listing gets. Same policy as
      // useSearch:
      //   - drop encrypted vault *content* (ciphertext name, useless to show and
      //     unmatchable), but
      //   - KEEP the vault *root* (clear-text name, so users can find/favorite
      //     their vault) and flag it so the share/copy/move guards engage and it
      //     can't be public-linked or copied out from here.
      const visible = (resources as Resource[])
        .filter((resource) => {
          const space = findSpaceById(resource.storageId)
          const claim = space ? getVaultClaim(extensionRegistry, space, resource.path) : null
          return !claim?.encryptsNames || claim.vaultRoot === resource.path
        })
        .map((resource) => {
          // show favorite project spaces as spaces (e.g. with their image), like the search does
          const projectSpace = getProjectSpaceOfRootItem(
            spacesStore.spaces,
            resource.parentFolderId
          )
          if (!projectSpace) {
            return resource
          }
          spacesStore.updateSpaceField({ id: projectSpace.id, field: 'starred', value: true })
          return projectSpace
        })
      for (const resource of visible) {
        const space = findSpaceById(resource.storageId)
        if (space) {
          markVaultStatus(extensionRegistry, space, [resource])
        }
      }

      resourcesStore.initResourceList({ currentFolder: null, resources: visible })
    })
  }
}
