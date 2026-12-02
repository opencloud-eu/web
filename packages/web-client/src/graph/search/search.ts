import { SearchApiFactory, SearchHit } from './../generated'
import { buildSearchResource } from '../../helpers'
import type { GraphFactoryOptions } from './../types'
import type { GraphSearch } from './types'

// the upper bound of SearchRequest.size in the spec
export const SEARCH_MAX_PAGE_SIZE = 500

export const SearchFactory = ({ axiosClient, config }: GraphFactoryOptions): GraphSearch => {
  const searchApiFactory = SearchApiFactory(config, config.basePath, axiosClient)

  const search: GraphSearch = {
    async query({ entityTypes = ['driveItem'], ...request }, { expand } = {}, requestOptions) {
      const { data } = await searchApiFactory.searchQuery(
        { requests: [{ entityTypes, ...request }] },
        expand?.length ? new Set(expand) : undefined,
        requestOptions
      )
      return data.value?.[0]?.hitsContainers?.[0] ?? {}
    },

    async searchResources(queryString, { limit }, requestOptions) {
      const hits: SearchHit[] = []
      let total: number | null = null

      const max = limit === 'all' ? Infinity : limit

      // the server caps a page, so for all hits (or a limit above the cap) page through
      while (hits.length < max) {
        const container = await search.query(
          {
            query: { queryString },
            from: hits.length,
            size: Math.min(SEARCH_MAX_PAGE_SIZE, max - hits.length)
          },
          { expand: ['thumbnails'] },
          requestOptions
        )

        const page = container.hits || []
        hits.push(...page)
        total = container.total ?? null

        if (!container.moreResultsAvailable || page.length === 0) {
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

  return search
}
