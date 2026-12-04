import { SDKSearch } from '../../../../src/search'
import { searchLimit } from '../../../../src/search/sdk/list'
import { mock } from 'vitest-mock-extended'
import { writable } from '@opencloud-eu/web-test-helpers'
import { ConfigStore } from '@opencloud-eu/web-pkg'

describe('SDKProvider', () => {
  it('is always available', () => {
    const search = new SDKSearch(vi.fn(), mock<ConfigStore>())
    expect(search.available).toBe(true)
  })

  describe('SDKProvider previewSearch', () => {
    it('is only available if not embedded', () => {
      ;[
        { options: { embed: { enabled: true } }, available: false },
        { options: { embed: { enabled: false } }, available: true },
        { options: { embed: undefined }, available: true },
        { options: {}, available: true },
        { options: undefined, available: true }
      ].forEach((v) => {
        const configStore = mock<ConfigStore>()
        writable(configStore).options = v.options as any

        const search = new SDKSearch(vi.fn(), configStore)

        expect(search.previewSearch.available).toBe(v.available)
      })
    })
  })

  describe('SDKProvider listSearch', () => {
    it('requests hidden results so that the resources store can filter them reactively', async () => {
      const searchFunction = vi.fn()
      const search = new SDKSearch(searchFunction, mock<ConfigStore>())

      await search.listSearch.search('foo')

      expect(searchFunction).toHaveBeenCalledWith('foo', searchLimit, { includeHidden: true })
    })
  })
})
