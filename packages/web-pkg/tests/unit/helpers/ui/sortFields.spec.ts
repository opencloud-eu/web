import { ShareTypes } from '@opencloud-eu/web-client'
import { SortDir } from '@opencloud-eu/design-system/helpers'
import { SortField, sortHelper } from '../../../../src/composables/sort'
import {
  filesSortFields,
  sharesSortFields,
  totalQuotaSort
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
    {
      title: 'files',
      fields: filesSortFields.table,
      table: ['name asc', 'size desc', 'mdate desc']
    },
    {
      title: 'shares',
      fields: sharesSortFields.table,
      table: ['name asc', 'sharedBy asc', 'sharedWith asc', 'sdate desc']
    }
  ])('offers the table columns of the $title list', ({ fields, table }) => {
    expect(columns(fields)).toEqual(table)
  })

  it.each([
    {
      title: 'files',
      preset: filesSortFields,
      tiles: [
        'name asc Name: A to Z / Z to A',
        'size desc Size: Small to large / Large to small',
        'mdate desc Modified: Old to new / New to old'
      ]
    },
    { title: 'shares', preset: sharesSortFields, tiles: ['name asc Name: A to Z / Z to A'] }
  ])('offers the tiles options of the $title list', ({ preset, tiles }) => {
    expect(options(preset.tiles)).toEqual(tiles)
  })

  describe('total quota', () => {
    const spaces = [
      { id: 'small', spaceQuota: { total: 10 } },
      { id: 'unrestricted', spaceQuota: { total: 0 } },
      { id: 'large', spaceQuota: { total: 1000 } }
    ]

    it('sorts unrestricted spaces first in descending order', () => {
      const sorted = sortHelper(spaces, [totalQuotaSort], 'totalQuota', SortDir.Desc)
      expect(sorted.map(({ id }) => id)).toEqual(['unrestricted', 'large', 'small'])
    })

    it('sorts unrestricted spaces last in ascending order', () => {
      const sorted = sortHelper(spaces, [totalQuotaSort], 'totalQuota', SortDir.Asc)
      expect(sorted.map(({ id }) => id)).toEqual(['small', 'large', 'unrestricted'])
    })
  })

  describe('shared by', () => {
    function share(name: string, sharers: (string | undefined)[]) {
      return { name, sharedBy: sharers.map((displayName) => ({ displayName })) }
    }

    function sorted(shares: ReturnType<typeof share>[], sortDir: SortDir) {
      return sortHelper(shares, sharesSortFields.table, 'sharedBy', sortDir).map(({ name }) => name)
    }

    it('sorts by the sharer in both directions', () => {
      const shares = [share('c', ['Zoe']), share('a', ['Anna']), share('b', ['Bert'])]
      expect(sorted(shares, SortDir.Asc)).toEqual(['a', 'b', 'c'])
      expect(sorted(shares, SortDir.Desc)).toEqual(['c', 'b', 'a'])
    })

    it('sorts a share from several sharers by all of them in alphabetical order', () => {
      const shares = [
        share('several', ['Zoe', 'Anna']),
        share('bert', ['Bert']),
        share('anna', ['Anna'])
      ]

      expect(sorted(shares, SortDir.Asc)).toEqual(['anna', 'several', 'bert'])
    })

    it('keeps the order of the sharers of a share', () => {
      const several = share('several', ['Zoe', 'Anna'])
      sorted([several, share('bert', ['Bert'])], SortDir.Asc)
      expect(several.sharedBy.map(({ displayName }) => displayName)).toEqual(['Zoe', 'Anna'])
    })

    it('sorts sharers without a display name first', () => {
      const shares = [share('anna', ['Anna']), share('unnamed', [undefined])]
      expect(sorted(shares, SortDir.Asc)).toEqual(['unnamed', 'anna'])
    })

    it('orders the sharers of a share numerically', () => {
      const shares = [share('ten', ['User 10']), share('both', ['User 10', 'User 9'])]
      expect(sorted(shares, SortDir.Asc)).toEqual(['both', 'ten'])
    })
  })

  describe('shared with', () => {
    function user(displayName: string) {
      return { displayName, shareType: ShareTypes.user.value }
    }

    it('keeps the order of the sharees of a share', () => {
      const report = {
        name: 'report',
        sharedWith: [user('Richard'), user('Marie'), user('Albert')]
      }

      sortHelper(
        [report, { name: 'notes', sharedWith: [user('Bob')] }],
        sharesSortFields.table,
        'sharedWith',
        SortDir.Asc
      )

      expect(report.sharedWith.map(({ displayName }) => displayName)).toEqual([
        'Richard',
        'Marie',
        'Albert'
      ])
    })
  })
})
