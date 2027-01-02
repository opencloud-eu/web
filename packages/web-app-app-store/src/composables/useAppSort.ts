import { Ref } from 'vue'
import { $gettext, dateSortDirLabels, nameSort, SortField, useSort } from '@opencloud-eu/web-pkg'
import { SortDir } from '@opencloud-eu/design-system/helpers'
import { App, AppVersion } from '../types'

// the release date is the one of the first release; apps without any release date count as oldest
function getFirstReleaseTime(versions: AppVersion[]) {
  const times = versions
    .filter(({ releaseDate }) => releaseDate)
    .map(({ releaseDate }) => new Date(releaseDate).valueOf())
  return times.length ? Math.min(...times) : 0
}

const sortFields: SortField[] = [
  nameSort,
  {
    name: 'release',
    label: $gettext('Release date'),
    prop: 'versions',
    sortable: getFirstReleaseTime,
    sortDir: SortDir.Desc,
    sortDirLabels: dateSortDirLabels
  }
]

export function useAppSort(apps: Ref<App[]>) {
  const {
    items: sortedApps,
    sortBy,
    sortDir,
    handleSort
  } = useSort({ items: apps, fields: sortFields, foldersFirst: false })

  return { sortFields, sortedApps, sortBy, sortDir, handleSort }
}
