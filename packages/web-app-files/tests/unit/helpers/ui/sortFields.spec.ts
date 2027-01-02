import { SortDir } from '@opencloud-eu/design-system/helpers'
import { SortField, sortHelper } from '@opencloud-eu/web-pkg'
import {
  spacesOverviewSortFields,
  trashOverviewSortFields,
  trashSortFields
} from '../../../../src/helpers/ui/sortFields'

function columns(fields: SortField[]) {
  return fields.map(({ name, sortDir }) => `${name} ${sortDir}`)
}

function options(fields: SortField[]) {
  return fields.map(({ name, sortDir, label, sortDirLabels }) => {
    return `${name} ${sortDir} ${label}: ${sortDirLabels.asc} / ${sortDirLabels.desc}`
  })
}

describe('sort fields', () => {
  it.each([
    { title: 'trash', fields: trashSortFields.table, table: ['name asc', 'ddate desc'] },
    {
      title: 'trash overview',
      fields: trashOverviewSortFields.table,
      table: ['name asc', 'indicators asc']
    },
    {
      title: 'spaces overview',
      fields: spacesOverviewSortFields.table,
      table: [
        'name asc',
        'totalQuota desc',
        'usedQuota desc',
        'remainingQuota desc',
        'indicators asc',
        'mdate desc'
      ]
    }
  ])('offers the table columns of the $title list', ({ fields, table }) => {
    expect(columns(fields)).toEqual(table)
  })

  it.each([
    { title: 'trash', preset: trashSortFields, tiles: ['name asc Name: A to Z / Z to A'] },
    {
      title: 'trash overview',
      preset: trashOverviewSortFields,
      tiles: [
        'name asc Name: A to Z / Z to A',
        'indicators asc Status: Contains deleted items first / Empty first'
      ]
    },
    {
      title: 'spaces overview',
      preset: spacesOverviewSortFields,
      tiles: [
        'name asc Name: A to Z / Z to A',
        'totalQuota desc Total quota: Small to large / Large to small',
        'usedQuota desc Used quota: Small to large / Large to small',
        'remainingQuota desc Remaining quota: Small to large / Large to small',
        'indicators asc Status: Enabled first / Disabled first',
        'mdate desc Modified: Old to new / New to old'
      ]
    }
  ])('offers the tiles options of the $title list', ({ preset, tiles }) => {
    expect(options(preset.tiles)).toEqual(tiles)
  })

  it('sorts the trash bins with deleted items first', () => {
    const spaces = [
      { id: 'empty', hasTrashedItems: false },
      { id: 'full', hasTrashedItems: true }
    ]
    const sorted = sortHelper(spaces, trashOverviewSortFields.table, 'indicators', SortDir.Asc)
    expect(sorted.map(({ id }) => id)).toEqual(['full', 'empty'])
  })
})
