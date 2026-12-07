import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useInviteTokensStore } from '../../../../src/composables/piniaStores/inviteTokens'

describe('invite tokens store', () => {
  it('recognizes a token that was set', () => {
    getWrapper((store) => {
      store.setTokens([{ id: 'a', token: 'a' }])
      expect(store.isOwnToken('a')).toBe(true)
      expect(store.isOwnToken('b')).toBe(false)
    })
  })

  it('recognizes a token that was added', () => {
    getWrapper((store) => {
      store.setTokens([{ id: 'a', token: 'a' }])
      store.addToken({ id: 'b', token: 'b' })
      expect(store.isOwnToken('a')).toBe(true)
      expect(store.isOwnToken('b')).toBe(true)
    })
  })

  it('replaces the tokens on set', () => {
    getWrapper((store) => {
      store.setTokens([{ id: 'a', token: 'a' }])
      store.setTokens([{ id: 'b', token: 'b' }])
      expect(store.isOwnToken('a')).toBe(false)
      expect(store.tokens).toHaveLength(1)
    })
  })

  it('keeps known tokens on merge and adds the unknown ones', () => {
    getWrapper((store) => {
      store.setTokens([{ id: 'a', token: 'a', link: 'https://example.org/a' }])
      store.mergeTokens([
        { id: 'a', token: 'a' },
        { id: 'b', token: 'b' }
      ])
      expect(store.tokens).toEqual([
        { id: 'a', token: 'a', link: 'https://example.org/a' },
        { id: 'b', token: 'b' }
      ])
    })
  })

  it.each([undefined, ''])('does not treat an empty token as own: %s', (token) => {
    getWrapper((store) => {
      store.setTokens([{ id: '', token: '' }])
      expect(store.isOwnToken(token)).toBe(false)
    })
  })
})

function getWrapper(setup: (store: ReturnType<typeof useInviteTokensStore>) => void) {
  const mocks = defaultComponentMocks()
  return getComposableWrapper(() => setup(useInviteTokensStore()), {
    mocks,
    provide: mocks,
    pluginOptions: { piniaOptions: { stubActions: false } }
  })
}
