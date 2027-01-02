import { IncomingShareResource, ShareResource } from '@opencloud-eu/web-client'
import { SortDir } from '@opencloud-eu/design-system/helpers'
import { SortField } from '../../composables/sort'
import { $gettext } from '../../utils/dummyGettext'

/**
 * The sort fields of a list, per view mode. The tiles view needs labels for each of its fields
 * and their directions. They are untranslated, the tiles view translates them when showing them.
 *
 * A list defines its preset where it's used. Only the sort fields and presets that several
 * packages need live here.
 */
export interface SortFieldsPreset {
  table: SortField[]
  tiles: SortField[]
}

function sortableDate(date: string) {
  return new Date(date).valueOf()
}

// sorts the sharees with users before groups and compares all of them, so that resources
// shared with several sharees don't get mixed up with the ones shared with a single sharee.
// Sorts a copy, so that the avatars keep their order.
function sortableSharedWith(sharedWith: ShareResource['sharedWith']) {
  if (!sharedWith.length) {
    return false
  }
  return [...sharedWith]
    .sort((a, b) => {
      if (a.shareType !== b.shareType) {
        return a.shareType < b.shareType ? -1 : 1
      }
      return a.displayName < b.displayName ? -1 : 1
    })
    .map((e) => e.displayName)
    .join()
}

// compares all sharers in alphabetical order, since their order from the server isn't stable
function sortableSharedBy(sharedBy: IncomingShareResource['sharedBy']) {
  return sharedBy
    .map(({ displayName }) => displayName || '')
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'accent', numeric: true }))
    .join()
}

// a total quota of 0 means unrestricted, which needs to be sorted as the largest value
function sortableTotalQuota(total: number) {
  return total === 0 ? Infinity : total
}

// disabled spaces get sorted after the enabled ones
function sortableDisabled(disabled: boolean) {
  return Number(!!disabled)
}

export const dateSortDirLabels: SortField['sortDirLabels'] = {
  [SortDir.Asc]: $gettext('Old to new'),
  [SortDir.Desc]: $gettext('New to old')
}
const sizeSortDirLabels: SortField['sortDirLabels'] = {
  [SortDir.Asc]: $gettext('Small to large'),
  [SortDir.Desc]: $gettext('Large to small')
}

export const nameSort: SortField = {
  name: 'name',
  label: $gettext('Name'),
  sortable: true,
  sortDir: SortDir.Asc,
  sortDirLabels: {
    [SortDir.Asc]: $gettext('A to Z'),
    [SortDir.Desc]: $gettext('Z to A')
  }
}
const sizeSort: SortField = {
  name: 'size',
  label: $gettext('Size'),
  sortable: true,
  sortDir: SortDir.Desc,
  sortDirLabels: sizeSortDirLabels
}
export const mdateSort: SortField = {
  name: 'mdate',
  label: $gettext('Modified'),
  sortable: sortableDate,
  sortDir: SortDir.Desc,
  sortDirLabels: dateSortDirLabels
}
const sdateSort: SortField = { name: 'sdate', sortable: sortableDate, sortDir: SortDir.Desc }
const sharedWithSort: SortField = {
  name: 'sharedWith',
  sortable: sortableSharedWith,
  sortDir: SortDir.Asc
}
const sharedBySort: SortField = {
  name: 'sharedBy',
  sortable: sortableSharedBy,
  sortDir: SortDir.Asc
}
export const totalQuotaSort: SortField = {
  name: 'totalQuota',
  label: $gettext('Total quota'),
  prop: 'spaceQuota.total',
  sortable: sortableTotalQuota,
  sortDir: SortDir.Desc,
  sortDirLabels: sizeSortDirLabels
}
export const usedQuotaSort: SortField = {
  name: 'usedQuota',
  label: $gettext('Used quota'),
  prop: 'spaceQuota.used',
  sortable: true,
  sortDir: SortDir.Desc,
  sortDirLabels: sizeSortDirLabels
}
export const remainingQuotaSort: SortField = {
  name: 'remainingQuota',
  label: $gettext('Remaining quota'),
  prop: 'spaceQuota.remaining',
  sortable: true,
  sortDir: SortDir.Desc,
  sortDirLabels: sizeSortDirLabels
}
export const disabledSort: SortField = {
  name: 'indicators',
  label: $gettext('Status'),
  prop: 'disabled',
  sortable: sortableDisabled,
  sortDir: SortDir.Asc,
  sortDirLabels: {
    [SortDir.Asc]: $gettext('Enabled first'),
    [SortDir.Desc]: $gettext('Disabled first')
  }
}

/** Folders and other plain file lists like favorites and search results. */
export const filesSortFields: SortFieldsPreset = {
  table: [nameSort, sizeSort, mdateSort],
  tiles: [nameSort, sizeSort, mdateSort]
}

/** Incoming and outgoing shares. */
export const sharesSortFields: SortFieldsPreset = {
  table: [nameSort, sharedBySort, sharedWithSort, sdateSort],
  tiles: [nameSort]
}
