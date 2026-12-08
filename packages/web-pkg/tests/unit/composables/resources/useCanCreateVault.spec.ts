import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { AbilityRule, SpaceResource } from '@opencloud-eu/web-client'
import { useCanCreateVault } from '../../../../src/composables/resources'
import { useUserStore } from '../../../../src/composables/piniaStores'

const createAll: AbilityRule = { action: 'create-all', subject: 'Vault' }
const createOwn: AbilityRule = { action: 'create', subject: 'Vault' }

function space(driveType: string, owned: boolean) {
  return mock<SpaceResource>({ driveType, isOwner: vi.fn(() => owned) })
}

describe('useCanCreateVault', () => {
  describe('canCreateVaultFolder', () => {
    it.each([
      { name: 'the own personal space', space: () => space('personal', true) },
      { name: 'a foreign personal space', space: () => space('personal', false) },
      { name: 'a project space', space: () => space('project', false) },
      { name: 'a share', space: () => space('share', false) }
    ])('allows a vault folder in $name with the permission for all spaces', ({ space }) => {
      getWrapper({
        abilities: [createAll],
        setup: ({ canCreateVaultFolder }) => {
          expect(canCreateVaultFolder(space())).toBe(true)
        }
      })
    })

    it('allows a vault folder in the own personal space with the permission for it', () => {
      getWrapper({
        abilities: [createOwn],
        setup: ({ canCreateVaultFolder }) => {
          const ownSpace = space('personal', true)
          expect(canCreateVaultFolder(ownSpace)).toBe(true)
          expect(ownSpace.isOwner).toHaveBeenCalledWith(useUserStore().user)
        }
      })
    })

    it.each([
      { name: 'a foreign personal space', space: () => space('personal', false) },
      // spaces the user manages are still no personal space
      { name: 'a project space', space: () => space('project', true) },
      { name: 'a share', space: () => space('share', true) }
    ])(
      'refuses a vault folder in $name with the permission for the own personal space only',
      ({ space }) => {
        getWrapper({
          abilities: [createOwn],
          setup: ({ canCreateVaultFolder }) => {
            expect(canCreateVaultFolder(space())).toBe(false)
          }
        })
      }
    )

    it.each([
      { name: 'the own personal space', space: () => space('personal', true) },
      { name: 'a project space', space: () => space('project', true) }
    ])('refuses a vault folder in $name without the permission', ({ space }) => {
      getWrapper({
        abilities: [],
        setup: ({ canCreateVaultFolder }) => {
          expect(canCreateVaultFolder(space())).toBe(false)
        }
      })
    })
  })

  describe('canCreateVaultSpace', () => {
    it.each([
      { name: 'allows', abilities: [createAll], expected: true },
      { name: 'refuses', abilities: [createOwn], expected: false },
      { name: 'refuses', abilities: [], expected: false }
    ])('$name a vault space with $abilities', ({ abilities, expected }) => {
      getWrapper({
        abilities,
        setup: ({ canCreateVaultSpace }) => {
          expect(canCreateVaultSpace()).toBe(expected)
        }
      })
    })
  })
})

function getWrapper({
  abilities,
  setup
}: {
  abilities: AbilityRule[]
  setup: (instance: ReturnType<typeof useCanCreateVault>) => void
}) {
  return {
    wrapper: getComposableWrapper(
      () => {
        const instance = useCanCreateVault()
        setup(instance)
      },
      { pluginOptions: { abilities } }
    )
  }
}
