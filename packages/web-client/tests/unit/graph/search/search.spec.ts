import { mock } from 'vitest-mock-extended'
import type { AxiosInstance } from 'axios'
import {
  Configuration,
  SearchAggregation,
  SearchHit,
  SearchRequest
} from '../../../../src/graph/generated'
import { SEARCH_MAX_PAGE_SIZE, SearchFactory } from '../../../../src/graph/search'

function hit(id: string): SearchHit {
  return {
    hitId: id,
    resource: {
      id,
      name: `${id}.txt`,
      parentReference: { driveId: 'storage$space', id: 'storage$space!space', path: '/' }
    }
  }
}

function getSearch(
  pages: { hits: SearchHit[]; total: number; more: boolean; aggregations?: SearchAggregation[] }[]
) {
  const axiosClient = mock<AxiosInstance>()
  const requests: SearchRequest[] = []
  axiosClient.request.mockImplementation(({ data }) => {
    const callRequests: SearchRequest[] = JSON.parse(data as string).requests
    const value = callRequests.map((request) => {
      requests.push(request)
      const page = pages[requests.length - 1]
      return {
        searchTerms: [request.query.queryString],
        hitsContainers: [
          {
            hits: page.hits,
            total: page.total,
            moreResultsAvailable: page.more,
            aggregations: page.aggregations
          }
        ]
      }
    })
    return Promise.resolve({ data: { value } })
  })
  const config = new Configuration({ basePath: 'https://cloud.test/graph' })
  return { search: SearchFactory({ axiosClient, config }), axiosClient, requests }
}

describe('graph search', () => {
  describe('queryBatch', () => {
    it('sends all requests in one call and returns their responses in order', async () => {
      const { search, axiosClient, requests } = getSearch([
        { hits: [hit('a')], total: 1, more: false },
        { hits: [], total: 4, more: true }
      ])

      const responses = await search.queryBatch([
        { entityTypes: ['driveItem'], query: { queryString: 'name:"*a*"' }, size: 10 },
        { entityTypes: ['driveItem'], query: { queryString: 'mediatype:image' }, size: 0 }
      ])

      expect(axiosClient.request).toHaveBeenCalledTimes(1)
      expect(requests).toEqual([
        { entityTypes: ['driveItem'], query: { queryString: 'name:"*a*"' }, size: 10 },
        { entityTypes: ['driveItem'], query: { queryString: 'mediatype:image' }, size: 0 }
      ])
      expect(responses.map(({ hitsContainers }) => hitsContainers[0].total)).toEqual([1, 4])
      expect(responses[0].hitsContainers[0].hits.map(({ hitId }) => hitId)).toEqual(['a'])
    })
  })

  describe('query', () => {
    it('passes the request through and returns the response as the server sent it', async () => {
      const aggregations: SearchAggregation[] = [
        { field: 'photo.cameraModel', buckets: [{ key: 'X100', count: 3 }] }
      ]
      const { search, axiosClient, requests } = getSearch([
        { hits: [], total: 3, more: true, aggregations }
      ])
      const request: SearchRequest = {
        entityTypes: ['driveItem'],
        query: { queryString: 'mediatype:image' },
        size: 0,
        aggregations: [{ field: 'photo.cameraModel', size: 10 }],
        aggregationFilters: ['photo.cameraModel:"X100"']
      }

      const response = await search.query(request)

      expect(requests).toEqual([request])
      expect(response).toEqual({
        searchTerms: ['mediatype:image'],
        hitsContainers: [{ hits: [], total: 3, moreResultsAvailable: true, aggregations }]
      })
      // nothing is expanded unless asked for
      const url = new URL(axiosClient.request.mock.calls[0][0].url)
      expect(url.searchParams.has('$expand')).toBe(false)
    })

    it('expands what it is asked for', async () => {
      const { search, axiosClient } = getSearch([{ hits: [], total: 0, more: false }])

      await search.query(
        { entityTypes: ['driveItem'], query: { queryString: 'a' } },
        { expand: ['thumbnails'] }
      )

      const url = new URL(axiosClient.request.mock.calls[0][0].url)
      expect(url.searchParams.get('$expand')).toBe('thumbnails')
    })
  })

  describe('queryResources', () => {
    it('asks for one page of the given size and maps the hits', async () => {
      const { search, axiosClient, requests } = getSearch([
        { hits: [hit('a'), hit('b')], total: 7, more: true }
      ])

      const { resources, totalResults } = await search.queryResources('name:"*a*"', { limit: 2 })

      expect(requests).toEqual([
        { entityTypes: ['driveItem'], query: { queryString: 'name:"*a*"' }, from: 0, size: 2 }
      ])
      const url = new URL(axiosClient.request.mock.calls[0][0].url)
      expect(url.searchParams.get('$expand')).toBe('thumbnails')
      expect(resources.map(({ id }) => id)).toEqual(['a', 'b'])
      expect(totalResults).toBe(7)
    })

    it('pages through all hits when asked for all of them', async () => {
      const first = Array.from({ length: SEARCH_MAX_PAGE_SIZE }, (_, i) => hit(`a${i}`))
      const { search, requests } = getSearch([
        { hits: first, total: SEARCH_MAX_PAGE_SIZE + 1, more: true },
        { hits: [hit('last')], total: SEARCH_MAX_PAGE_SIZE + 1, more: false }
      ])

      const { resources } = await search.queryResources('is:favorite', { limit: 'all' })

      expect(requests.map(({ from, size }) => [from, size])).toEqual([
        [0, SEARCH_MAX_PAGE_SIZE],
        [SEARCH_MAX_PAGE_SIZE, SEARCH_MAX_PAGE_SIZE]
      ])
      expect(resources).toHaveLength(SEARCH_MAX_PAGE_SIZE + 1)
    })

    it('pages up to a limit above the page size', async () => {
      const first = Array.from({ length: SEARCH_MAX_PAGE_SIZE }, (_, i) => hit(`a${i}`))
      const second = Array.from({ length: 100 }, (_, i) => hit(`b${i}`))
      const { search, requests } = getSearch([
        { hits: first, total: 2000, more: true },
        { hits: second, total: 2000, more: true }
      ])

      const { resources } = await search.queryResources('a', { limit: SEARCH_MAX_PAGE_SIZE + 100 })

      expect(requests.map(({ from, size }) => [from, size])).toEqual([
        [0, SEARCH_MAX_PAGE_SIZE],
        [SEARCH_MAX_PAGE_SIZE, 100]
      ])
      expect(resources).toHaveLength(SEARCH_MAX_PAGE_SIZE + 100)
    })

    it('drops duplicate hits', async () => {
      const { search } = getSearch([{ hits: [hit('a'), hit('a')], total: 2, more: false }])

      const { resources } = await search.queryResources('a', { limit: 10 })

      expect(resources.map(({ id }) => id)).toEqual(['a'])
    })

    it('passes the abort signal on', async () => {
      const { search, axiosClient } = getSearch([{ hits: [], total: 0, more: false }])
      const { signal } = new AbortController()

      await search.queryResources('a', { limit: 10 }, { signal })

      expect(axiosClient.request.mock.calls[0][0].signal).toBe(signal)
    })
  })
})
