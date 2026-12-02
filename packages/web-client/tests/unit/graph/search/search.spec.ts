import { mock } from 'vitest-mock-extended'
import type { AxiosInstance } from 'axios'
import { Configuration, SearchHit, SearchRequest } from '../../../../src/graph/generated'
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

function getSearch(pages: { hits: SearchHit[]; total: number; more: boolean }[]) {
  const axiosClient = mock<AxiosInstance>()
  const requests: SearchRequest[] = []
  axiosClient.request.mockImplementation(({ data }) => {
    const request = JSON.parse(data as string).requests[0]
    requests.push(request)
    const page = pages[requests.length - 1]
    return Promise.resolve({
      data: {
        value: [
          {
            hitsContainers: [
              { hits: page.hits, total: page.total, moreResultsAvailable: page.more }
            ]
          }
        ]
      }
    })
  })
  const config = new Configuration({ basePath: 'https://cloud.test/graph' })
  return { search: SearchFactory({ axiosClient, config }), axiosClient, requests }
}

describe('graph search', () => {
  it('asks for one page of the given size and maps the hits', async () => {
    const { search, axiosClient, requests } = getSearch([
      { hits: [hit('a'), hit('b')], total: 7, more: true }
    ])

    const { resources, totalResults } = await search.searchResources('name:"*a*"', { limit: 2 })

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

    const { resources } = await search.searchResources('is:favorite', { limit: 'all' })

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

    const { resources } = await search.searchResources('a', { limit: SEARCH_MAX_PAGE_SIZE + 100 })

    expect(requests.map(({ from, size }) => [from, size])).toEqual([
      [0, SEARCH_MAX_PAGE_SIZE],
      [SEARCH_MAX_PAGE_SIZE, 100]
    ])
    expect(resources).toHaveLength(SEARCH_MAX_PAGE_SIZE + 100)
  })

  it('drops duplicate hits', async () => {
    const { search } = getSearch([{ hits: [hit('a'), hit('a')], total: 2, more: false }])

    const { resources } = await search.searchResources('a', { limit: 10 })

    expect(resources.map(({ id }) => id)).toEqual(['a'])
  })

  it('passes the abort signal on', async () => {
    const { search, axiosClient } = getSearch([{ hits: [], total: 0, more: false }])
    const { signal } = new AbortController()

    await search.searchResources('a', { limit: 10 }, { signal })

    expect(axiosClient.request.mock.calls[0][0].signal).toBe(signal)
  })
})
