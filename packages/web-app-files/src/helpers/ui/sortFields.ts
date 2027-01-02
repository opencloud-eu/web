import { SortDir } from '@opencloud-eu/design-system/helpers'
import {
  $gettext,
  disabledSort,
  mdateSort,
  nameSort,
  remainingQuotaSort,
  SortField,
  SortFieldsPreset,
  totalQuotaSort,
  usedQuotaSort
} from '@opencloud-eu/web-pkg'

function sortableDate(date: string) {
  return new Date(date).valueOf()
}

// empty trash bins get sorted after the ones that contain deleted items
function sortableHasTrashedItems(hasTrashedItems: boolean) {
  return Number(!hasTrashedItems)
}

const ddateSort: SortField = { name: 'ddate', sortable: sortableDate, sortDir: SortDir.Desc }
const hasTrashedItemsSort: SortField = {
  name: 'indicators',
  label: $gettext('Status'),
  prop: 'hasTrashedItems',
  sortable: sortableHasTrashedItems,
  sortDir: SortDir.Asc,
  sortDirLabels: {
    [SortDir.Asc]: $gettext('Contains deleted items first'),
    [SortDir.Desc]: $gettext('Empty first')
  }
}

/** The deleted resources of a trash bin. */
export const trashSortFields: SortFieldsPreset = {
  table: [nameSort, ddateSort],
  tiles: [nameSort]
}

/** The trash bins of all spaces. */
export const trashOverviewSortFields: SortFieldsPreset = {
  table: [nameSort, hasTrashedItemsSort],
  tiles: [nameSort, hasTrashedItemsSort]
}

/** The spaces overview. It doesn't show the members, so they can't be sorted by. */
export const spacesOverviewSortFields: SortFieldsPreset = {
  table: [nameSort, totalQuotaSort, usedQuotaSort, remainingQuotaSort, disabledSort, mdateSort],
  tiles: [nameSort, totalQuotaSort, usedQuotaSort, remainingQuotaSort, disabledSort, mdateSort]
}
