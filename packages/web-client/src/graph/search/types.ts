import type { SearchResource } from '../../helpers'
import type { GraphRequestOptions } from '../types'

export interface SearchResourcesOptions {
  // the maximum number of hits, null or undefined for all of them
  limit?: number | null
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
    options?: SearchResourcesOptions,
    requestOptions?: GraphRequestOptions
  ): Promise<SearchResourcesResult>
}
