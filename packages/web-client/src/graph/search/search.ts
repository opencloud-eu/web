import { SearchApiFactory, SearchHit } from './../generated'
import { buildSearchResource } from '../../helpers'
import type { GraphFactoryOptions } from './../types'
import type { GraphSearch } from './types'

// the upper bound of SearchRequest.size in the spec
export const SEARCH_MAX_PAGE_SIZE = 500

export const SearchFactory = ({ axiosClient, config }: GraphFactoryOptions): GraphSearch => {
  const searchApiFactory = SearchApiFactory(config, config.basePath, axiosClient)

  const search: GraphSearch = {
    async query(request, options, requestOptions) {
      const [response] = await search.queryBatch([request], options, requestOptions)
      return response
    },

    async queryBatch(requests, { expand } = {}, requestOptions) {
      const { data } = await searchApiFactory.searchQuery(
        { requests },
        expand?.length ? new Set(expand) : undefined,
        requestOptions
      )
      return data.value || []
    },

    async queryResources(queryString, { limit }, requestOptions) {
      const hits: SearchHit[] = []
      let total: number | null = null

      const max = limit === 'all' ? Infinity : limit

      // the server caps a page, so for all hits (or a limit above the cap) page through
      while (hits.length < max) {
        const response = await search.query(
          {
            entityTypes: ['driveItem'],
            query: { queryString },
            from: hits.length,
            size: Math.min(SEARCH_MAX_PAGE_SIZE, max - hits.length)
          },
          { expand: ['thumbnails'] },
          requestOptions
        )

        // one container per queried entity type, so the only one for driveItem
        const container = response?.hitsContainers?.[0]
        const page = container?.hits || []
        hits.push(...page)
        total = container?.total ?? null

        if (!container?.moreResultsAvailable || page.length === 0) {
          break
        }
      }

      // dedupe based on id, an item can be reachable through more than one drive
      const seen = new Set<string>()
      const resources = hits.map(buildSearchResource).filter((r) => {
        if (seen.has(r.id)) {
          return false
        }
        seen.add(r.id)
        return true
      })
      return {
        resources,
        totalResults: total
      }
    }
  }

  return search
}
