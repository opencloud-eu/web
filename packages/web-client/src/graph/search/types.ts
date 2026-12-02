import type { SearchResource } from '../../helpers'
import type { GraphRequestOptions } from '../types'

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
  // searchResources runs a KQL query over the driveItems of all drives the
  // user can access and returns the hits in the order the server ranked them
  searchResources(
    queryString: string,
    options: SearchResourcesOptions,
    requestOptions?: GraphRequestOptions
  ): Promise<SearchResourcesResult>
}
