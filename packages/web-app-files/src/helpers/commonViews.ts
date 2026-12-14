import type { Router } from 'vue-router'
import { isLocationCommonActive } from '@opencloud-eu/web-pkg'

/** whether favorites or search results are open, they list resources of several folders */
export function isCommonViewActive(router: Router) {
  return (
    isLocationCommonActive(router, 'files-common-favorites') ||
    isLocationCommonActive(router, 'files-common-search')
  )
}
