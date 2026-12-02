import { SearchApiFactory, SearchHit } from './../generated'
import { buildSearchResource } from '../../helpers'
import type { GraphFactoryOptions } from './../types'
import type { GraphSearch } from './types'

// the upper bound of SearchRequest.size in the spec
export const SEARCH_MAX_PAGE_SIZE = 500

export const SearchFactory = ({ axiosClient, config }: GraphFactoryOptions): GraphSearch => {
  const searchApiFactory = SearchApiFactory(config, config.basePath, axiosClient)

  return {
    async searchResources(queryString, { limit = null } = {}, requestOptions) {
      const hits: SearchHit[] = []
      let total: number | null = null

      // the server caps a page, so without a limit (or above the cap) page through
      while (limit === null || hits.length < limit) {
        const size = Math.min(SEARCH_MAX_PAGE_SIZE, (limit ?? Infinity) - hits.length)
        const { data } = await searchApiFactory.searchQuery(
          {
            requests: [
              {
                entityTypes: ['driveItem'],
                query: { queryString },
                from: hits.length,
                size
              }
            ]
          },
          new Set(['thumbnails']),
          requestOptions
        )

        const container = data.value?.[0]?.hitsContainers?.[0]
        const page = container?.hits || []
        hits.push(...page)
        total = container?.total ?? null

        if (!container?.moreResultsAvailable || page.length === 0) {
          break
        }
      }

      const resources = hits.map(buildSearchResource)
      return {
        // dedupe based on id, an item can be reachable through more than one drive
        resources: resources.filter(
          (r, index, self) => self.findIndex((t) => t.id === r.id) === index
        ),
        totalResults: total
      }
    }
  }
}
