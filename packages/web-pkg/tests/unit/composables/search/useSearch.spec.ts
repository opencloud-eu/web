import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { CapabilityStore, useSearch } from '../../../../src/composables'
import { SearchResource, SpaceResource } from '@opencloud-eu/web-client'

describe('useSearch', () => {
  describe('method "search"', () => {
    it('can search', async () => {
      const files = [
        { id: 'foo', name: 'foo' },
        { id: 'bar', name: 'bar' },
        { id: 'baz', name: 'baz' }
      ] as SearchResource[]

      const wrapper = createWrapper({ resources: files })

      const noTermResult = await wrapper.vm.search('', 10)
      expect(noTermResult).toEqual({ totalResults: null, values: [] })

      const withTermResult = await wrapper.vm.search('foo', 10)
      expect(withTermResult.values.map((r) => r.data)).toMatchObject(files)
    })
    it('properly returns space resources', async () => {
      const files = [{ id: 'foo', name: 'foo', parentFolderId: '2' }] as SearchResource[]

      const wrapper = createWrapper({ resources: files })

      const withTerm = await wrapper.vm.search('foo', 10)
      expect(withTerm.values.map((r) => r.data)[0].id).toEqual('2')
    })
    describe('hidden files', () => {
      const files = [
        { id: 'foo', name: 'foo' },
        { id: 'hidden', name: '.hidden' }
      ] as SearchResource[]

      it('filters hidden results by default if hidden files are not shown', async () => {
        const wrapper = createWrapper({ resources: files, areHiddenFilesShown: false })
        const result = await wrapper.vm.search('foo', 10)
        expect(result.values.map((r) => r.id)).toEqual(['foo'])
      })
      it('keeps hidden results if requested even if hidden files are not shown', async () => {
        const wrapper = createWrapper({ resources: files, areHiddenFilesShown: false })
        const result = await wrapper.vm.search('foo', null, { includeHidden: true })
        expect(result.values.map((r) => r.id)).toEqual(['foo', 'hidden'])
      })
    })
  })
  describe('method "buildSearchTerm"', () => {
    it('matches the term against names, contents and tags', () => {
      const wrapper = createWrapper({ searchProperties: { content: true, tag: true } })
      expect(wrapper.vm.buildSearchTerm({ term: 'test' })).toBe(
        '(name:"*test*" OR content:"test" OR tag:"*test*")'
      )
    })
    it('does not match tags if the server does not support searching them', () => {
      const wrapper = createWrapper({ searchProperties: { content: true, tag: false } })
      expect(wrapper.vm.buildSearchTerm({ term: 'test' })).toBe('(name:"*test*" OR content:"test")')
    })
    it('only matches names in a title only search', () => {
      const wrapper = createWrapper({ searchProperties: { content: true, tag: true } })
      expect(wrapper.vm.buildSearchTerm({ term: 'test', isTitleOnlySearch: true })).toBe(
        'name:"*test*"'
      )
    })
    it('ignores spaces around the term', () => {
      const wrapper = createWrapper({ searchProperties: { content: true, tag: true } })
      expect(wrapper.vm.buildSearchTerm({ term: ' test ' })).toBe(
        wrapper.vm.buildSearchTerm({ term: 'test' })
      )
    })
    it('doubles quotes in the term', () => {
      const wrapper = createWrapper({ searchProperties: { content: true, tag: true } })
      expect(wrapper.vm.buildSearchTerm({ term: 'say "hi"' })).toBe(
        '(name:"*say ""hi""*" OR content:"say ""hi""" OR tag:"*say ""hi""*")'
      )
    })
    it('doubles quotes in tag filters', () => {
      const wrapper = createWrapper()
      expect(wrapper.vm.buildSearchTerm({ term: undefined, tags: 'a"b+c' })).toBe(
        'tag:("a""b" OR "c")'
      )
    })
  })
  describe('method "buildSearchTermFromQuery"', () => {
    it('builds the search term from the term and all filters of the query', () => {
      const wrapper = createWrapper({ searchProperties: { content: true, tag: true } })
      expect(
        wrapper.vm.buildSearchTermFromQuery({
          term: 'test',
          q_titleOnly: 'true',
          q_tags: 'work',
          q_lastModified: 'today',
          q_mediaType: 'image+video',
          scope: 'folder-id',
          useScope: 'true'
        })
      ).toBe(
        'name:"*test*" AND tag:("work") AND mtime:today AND mediatype:("image" OR "video") AND scope:folder-id'
      )
    })
    it('ignores the scope if it is not used', () => {
      const wrapper = createWrapper()
      expect(wrapper.vm.buildSearchTermFromQuery({ term: 'test', scope: 'folder-id' })).toBe(
        'name:"*test*"'
      )
    })
  })
})

const createWrapper = ({
  resources = [],
  searchProperties = { content: false, tag: false },
  areHiddenFilesShown = true
}: {
  resources?: SearchResource[]
  searchProperties?: { content: boolean; tag: boolean }
  areHiddenFilesShown?: boolean
} = {}) => {
  const spaces = [
    {
      id: '1',
      fileId: '1',
      driveType: 'personal',
      getDriveAliasAndItem: () => 'personal/admin'
    },
    {
      id: '2',
      driveType: 'project',
      name: 'New space',
      getDriveAliasAndItem: vi.fn()
    }
  ] as unknown as SpaceResource[]

  const mocks = defaultComponentMocks({})
  const capabilities = {
    spaces: { projects: true },
    search: {
      property: {
        content: { enabled: searchProperties.content },
        tag: { enabled: searchProperties.tag }
      }
    }
  } satisfies Partial<CapabilityStore['capabilities']>

  mocks.$clientService.graphAuthenticated.search.searchResources.mockResolvedValue({
    resources,
    totalResults: resources.length
  })

  return getComposableWrapper(
    () => {
      const { search, buildSearchTerm, buildSearchTermFromQuery } = useSearch()

      return {
        search,
        buildSearchTerm,
        buildSearchTermFromQuery
      }
    },
    {
      mocks,
      provide: mocks,
      pluginOptions: {
        piniaOptions: {
          spacesState: { spaces },
          capabilityState: { capabilities },
          resourcesStore: { areHiddenFilesShown }
        }
      }
    }
  )
}
