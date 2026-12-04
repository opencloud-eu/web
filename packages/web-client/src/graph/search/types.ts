import type { SearchQueryExpandEnum, SearchRequest, SearchResponse } from '../generated'
import type { SearchResource } from '../../helpers'
import type { GraphRequestOptions } from '../types'

export interface SearchQueryOptions {
  // relations to expand on the hits, e.g. thumbnails
  expand?: SearchQueryExpandEnum[]
}

export interface QueryResourcesOptions {
  // the maximum number of hits. 'all' pages through every hit, which can mean
  // many requests, so callers have to ask for it explicitly.
  limit: number | 'all'
}

export interface QueryResourcesResult {
  resources: SearchResource[]
  totalResults: number | null
}

export interface GraphSearch {
  // query runs one search request and returns its response as the server sent
  // it, with the hits containers, their aggregations and paging info
  query(
    request: SearchRequest,
    options?: SearchQueryOptions,
    requestOptions?: GraphRequestOptions
  ): Promise<SearchResponse>

  // queryBatch runs several search requests in one call and returns their
  // responses in the order of the requests. The server takes at most 5.
  queryBatch(
    requests: SearchRequest[],
    options?: SearchQueryOptions,
    requestOptions?: GraphRequestOptions
  ): Promise<SearchResponse[]>

  // queryResources runs a KQL query over the driveItems of all drives the
  // user can access and returns the hits as resources, in the order the
  // server ranked them
  queryResources(
    queryString: string,
    options: QueryResourcesOptions,
    requestOptions?: GraphRequestOptions
  ): Promise<QueryResourcesResult>
}
