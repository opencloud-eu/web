import { useVaultIndicator } from '../../../../src/composables/extensions/useVaultIndicator'

let unlocked = false
let unlockedSpaceId = 'space-1'
let claim: any = null
let matchedSpace: any = { id: 'space-1' }

vi.mock('@opencloud-eu/web-pkg', () => ({
  getVaultClaim: vi.fn(() => claim),
  useExtensionRegistry: () => ({}),
  useVaultStore: () => ({
    isUnlocked: (spaceId: string) => unlocked && spaceId === unlockedSpaceId
  }),
  useGetMatchingSpace: () => ({ getMatchingSpace: () => matchedSpace }),
  VAULT_LOCKED_INDICATOR_TYPE: 'vault-locked',
  VAULT_UNLOCKED_INDICATOR_TYPE: 'vault-unlocked'
}))

vi.mock('vue3-gettext', () => ({ useGettext: () => ({ $gettext: (s: string) => s }) }))

const vaultRoot = '/my.vault'
const resource = (overrides: Record<string, unknown> = {}) =>
  ({ id: 'r1', path: vaultRoot, storageId: 'space-1', isInVault: true, ...overrides }) as any

beforeEach(() => {
  vi.clearAllMocks()
  unlocked = false
  unlockedSpaceId = 'space-1'
  claim = { vaultRoot }
  matchedSpace = { id: 'space-1' }
})

describe('vault resource indicator', () => {
  const getIndicators = (res: any) => useVaultIndicator().getResourceIndicators(res)

  it('returns nothing for a resource outside any vault', () => {
    expect(getIndicators(resource({ isInVault: false }))).toBeUndefined()
  })

  it('returns nothing when no extension claims the path', () => {
    claim = null
    expect(getIndicators(resource())).toBeUndefined()
  })

  it('shows a closed padlock for a locked vault root', () => {
    unlocked = false
    const indicators = getIndicators(resource()) as any[]
    expect(indicators).toHaveLength(1)
    expect(indicators[0].icon).toBe('lock-2')
    expect(indicators[0].type).toBe('vault-locked')
  })

  it('shows an open padlock for an unlocked vault root', () => {
    unlocked = true
    const indicators = getIndicators(resource()) as any[]
    expect(indicators).toHaveLength(1)
    expect(indicators[0].icon).toBe('lock-unlock')
    expect(indicators[0].type).toBe('vault-unlocked')
  })

  it('annotates content inside an unlocked vault', () => {
    unlocked = true
    const indicators = getIndicators(resource({ path: '/my.vault/sub/file.txt' })) as any[]
    expect(indicators).toHaveLength(1)
    expect(indicators[0].type).toBe('vault-unlocked')
  })

  it('does not annotate content while the vault is locked', () => {
    unlocked = false
    expect(getIndicators(resource({ path: '/my.vault/sub/file.txt' }))).toBeUndefined()
  })

  describe('share spaces', () => {
    const shareSpaceId = 'provider$space!node'

    beforeEach(() => {
      matchedSpace = { id: shareSpaceId }
      unlockedSpaceId = shareSpaceId
      unlocked = true
    })

    it('checks the unlock state by space id instead of storage id', () => {
      const indicators = getIndicators(resource({ storageId: 'provider$space' })) as any[]
      expect(indicators).toHaveLength(1)
      expect(indicators[0].type).toBe('vault-unlocked')
    })
  })

  describe('vault spaces', () => {
    // A space is its own space context, so the store lookup must not be needed.
    const vaultSpace = () => resource({ id: 'space-1', type: 'space', path: '/', isFolder: true })

    beforeEach(() => {
      claim = { vaultRoot: '/' }
      matchedSpace = null
    })

    it('shows a closed padlock for a locked vault space', () => {
      const indicators = getIndicators(vaultSpace()) as any[]
      expect(indicators).toHaveLength(1)
      expect(indicators[0].type).toBe('vault-locked')
    })

    it('shows an open padlock for an unlocked vault space', () => {
      unlocked = true
      const indicators = getIndicators(vaultSpace()) as any[]
      expect(indicators).toHaveLength(1)
      expect(indicators[0].type).toBe('vault-unlocked')
    })

    it('returns nothing for a space that is no vault', () => {
      claim = null
      expect(getIndicators(vaultSpace())).toBeUndefined()
    })
  })
})
