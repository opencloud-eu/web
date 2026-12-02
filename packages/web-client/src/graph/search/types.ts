import type { SearchHitsContainer, SearchQueryExpandEnum, SearchRequest } from '../generated'
import type { SearchResource } from '../../helpers'
import type { GraphRequestOptions } from '../types'

// a search request, driveItem being the only entity type it defaults to
export type SearchQueryRequest = Omit<SearchRequest, 'entityTypes'> &
  Partial<Pick<SearchRequest, 'entityTypes'>>

export interface SearchQueryOptions {
  // relations to expand on the hits, e.g. thumbnails
  expand?: SearchQueryExpandEnum[]
}

export interface SearchResourcesOptions {
  // the maximum number of hits. 'all' pages through every hit, which can mean
  // many requests, so callers have to ask for it explicitly.
  limit: number | 'all'
}

export interface SearchResourcesResult {
  resources: SearchResource[]
  totalResults: number | null
}

export interface GraphSearch {
  // query runs one search request and returns its hits container as the
  // server sent it, with the aggregations and paging info. Use it for
  // anything beyond a plain list of resources, e.g. aggregations only
  // (size: 0), aggregation filters or own paging.
  query(
    request: SearchQueryRequest,
    options?: SearchQueryOptions,
    requestOptions?: GraphRequestOptions
  ): Promise<SearchHitsContainer>

  // searchResources runs a KQL query over the driveItems of all drives the
  // user can access and returns the hits as resources, in the order the
  // server ranked them
  searchResources(
    queryString: string,
    options: SearchResourcesOptions,
    requestOptions?: GraphRequestOptions
  ): Promise<SearchResourcesResult>
}
