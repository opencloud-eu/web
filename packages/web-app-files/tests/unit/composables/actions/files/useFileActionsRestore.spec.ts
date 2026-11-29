import { useFileActionsRestore } from '../../../../../src/composables/actions'
import { mock } from 'vitest-mock-extended'
import {
  defaultComponentMocks,
  getComposableWrapper,
  RouteLocation
} from '@opencloud-eu/web-test-helpers'
import {
  FileActionOptions,
  ConflictDialog,
  eventBus,
  getVaultClaim,
  getVaultNameMaxBytes,
  resolveVaultEngine,
  resourcesChangedEventTopic,
  ResolveConflict,
  ResolveStrategy,
  useMessages,
  useModals,
  useResourcesStore,
  useRestoreWorker,
  VaultClaim,
  VaultEngine
} from '@opencloud-eu/web-pkg'
import { flushPromises } from '@vue/test-utils'
import { unref } from 'vue'
import { HttpError, Resource, TrashResource } from '@opencloud-eu/web-client'
import { ProjectSpaceResource, SpaceResource } from '@opencloud-eu/web-client'

vi.mock('@opencloud-eu/web-pkg', async (importOriginal) => ({
  ...(await importOriginal<any>()),
  useRestoreWorker: vi.fn(),
  getVaultNameMaxBytes: vi.fn(),
  getVaultClaim: vi.fn(),
  resolveVaultEngine: vi.fn()
}))

describe('restore', () => {
  beforeEach(() => {
    vi.mocked(getVaultClaim).mockReturnValue(null)
    vi.mocked(resolveVaultEngine).mockResolvedValue(null)
  })

  describe('isVisible property', () => {
    it('should be false when no resource is given', () => {
      getWrapper({
        setup: ({ actions }, { space }) => {
          expect(unref(actions)[0].isVisible({ space, resources: [] })).toBe(false)
        }
      })
    })
    it('should be true when permission is sufficient', () => {
      getWrapper({
        setup: ({ actions }, { space }) => {
          expect(
            unref(actions)[0].isVisible({
              space,
              resources: [{ canBeRestored: () => true, ddate: '2020-01-01' }] as TrashResource[]
            })
          ).toBe(true)
        }
      })
    })
    it('should be false when permission is not sufficient', () => {
      getWrapper({
        setup: ({ actions }, { space }) => {
          expect(
            unref(actions)[0].isVisible({
              space,
              resources: [{ canBeRestored: () => false, ddate: '2020-01-01' }] as TrashResource[]
            })
          ).toBe(false)
        }
      })
    })
    it('should be false in a space trash bin with insufficient permissions', () => {
      getWrapper({
        driveType: 'project',
        setup: ({ actions }, { space }) => {
          expect(
            unref(actions)[0].isVisible({
              space,
              resources: [{ canBeRestored: () => true, ddate: '2020-01-01' }] as TrashResource[]
            })
          ).toBe(false)
        }
      })
    })
  })

  describe('method "restoreResources"', () => {
    it('should show message on success', () => {
      const resourcesToRestore = [{ id: '1', path: '/1' }] as TrashResource[]

      getWrapper({
        setup: ({ restoreResources }, { space }) => {
          restoreResources(space, resourcesToRestore, [])

          const { showMessage } = useMessages()
          expect(showMessage).toHaveBeenCalledTimes(1)

          const { removeResources, resetSelection } = useResourcesStore()
          expect(removeResources).toHaveBeenCalledTimes(1)
          expect(resetSelection).toHaveBeenCalledTimes(1)
        },
        restoreResult: { successful: resourcesToRestore, failed: [] }
      })
    })

    describe('when done', () => {
      it('reports the restore after the view got updated, then reloads the quota', async () => {
        const resourcesToRestore = [{ id: '1', path: '/a/1' }] as TrashResource[]
        const publish = vi.spyOn(eventBus, 'publish')
        const onRestoreComplete = vi.fn()
        const { instance, mocks } = getWrapper({
          onRestoreComplete,
          restoreResult: { successful: resourcesToRestore, failed: [] }
        })

        instance.restoreResources(mocks.space, resourcesToRestore, ['/a'])
        await flushPromises()

        expect(publish).toHaveBeenCalledWith(resourcesChangedEventTopic, {
          kind: 'restored',
          space: mocks.space,
          resources: resourcesToRestore,
          createdFolderPaths: ['/a']
        })
        const publishCall = publish.mock.calls.findIndex(([topic]) => {
          return topic === resourcesChangedEventTopic
        })
        const publishOrder = publish.mock.invocationCallOrder[publishCall]
        const { removeResources } = useResourcesStore()
        const { getDrive } = mocks.$clientService.graphAuthenticated.drives
        expect(vi.mocked(removeResources).mock.invocationCallOrder[0]).toBeLessThan(publishOrder)
        expect(onRestoreComplete.mock.invocationCallOrder[0]).toBeLessThan(publishOrder)
        expect(vi.mocked(getDrive).mock.invocationCallOrder[0]).toBeGreaterThan(publishOrder)
      })
      it.each([
        { title: 'the quota reload', failing: 'quota' },
        { title: 'the view update', failing: 'view' }
      ])('reports the restore also when $title fails', async ({ failing }) => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined)
        const resourcesToRestore = [{ id: '1', path: '/a/1' }] as TrashResource[]
        const publish = vi.spyOn(eventBus, 'publish')
        const onRestoreComplete = vi.fn()
        if (failing === 'view') {
          onRestoreComplete.mockRejectedValue(new Error('list failed'))
        }
        const { instance, mocks } = getWrapper({
          onRestoreComplete,
          restoreResult: { successful: resourcesToRestore, failed: [] }
        })
        if (failing === 'quota') {
          mocks.$clientService.graphAuthenticated.drives.getDrive.mockRejectedValue(
            new Error('quota failed')
          )
        }

        instance.restoreResources(mocks.space, resourcesToRestore, [])
        await flushPromises()

        expect(onRestoreComplete).toHaveBeenCalledOnce()
        expect(publish).toHaveBeenCalledWith(resourcesChangedEventTopic, expect.anything())
      })
    })
    it('should show message on error', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const resourcesToRestore = [{ id: '1', path: '/1' }] as TrashResource[]

      getWrapper({
        setup: ({ restoreResources }, { space }) => {
          restoreResources(space, resourcesToRestore, [])

          const { showErrorMessage } = useMessages()
          expect(showErrorMessage).toHaveBeenCalledTimes(1)

          const { removeResources } = useResourcesStore()
          expect(removeResources).toHaveBeenCalledTimes(0)
        },
        restoreResult: {
          successful: [],
          failed: [{ resource: resourcesToRestore[0], error: new HttpError('', undefined) }]
        }
      })
    })
  })

  it('should request parent folder on collecting restore conflicts', async () => {
    const { instance, mocks } = getWrapper()
    const { space, $clientService: clientService } = mocks
    const resource = { id: '1', path: '1', name: '1' } as TrashResource
    await instance.collectConflicts(space, [resource])

    expect(clientService.webdav.listFiles).toHaveBeenCalledWith(expect.anything(), {
      path: '.'
    })
  })

  it('should collect duplicates within resources apart from conflicts', async () => {
    const { instance, mocks } = getWrapper()
    const { space } = mocks
    const resourceOne = { id: '1', path: '1', name: '1' } as TrashResource
    const resourceTwo = { id: '2', path: '1', name: '1' } as TrashResource
    const { conflicts, batchDuplicates } = await instance.collectConflicts(space, [
      resourceOne,
      resourceTwo
    ])

    expect(conflicts).toEqual([])
    expect(batchDuplicates).toEqual([resourceTwo])
  })

  it.each([
    {
      description: 'without existing resource',
      existing: [],
      strategy: undefined,
      expected: ['/file.txt', '/file (1).txt'],
      overwriteIds: []
    },
    {
      description: 'after "Replace"',
      existing: ['file.txt'],
      strategy: ResolveStrategy.REPLACE,
      expected: ['/file.txt', '/file (1).txt'],
      overwriteIds: ['1']
    },
    {
      description: 'after "Keep both"',
      existing: ['file.txt'],
      strategy: ResolveStrategy.KEEP_BOTH,
      expected: ['/file (1).txt', '/file (2).txt'],
      overwriteIds: []
    }
  ])(
    'should restore a duplicate within resources as copy $description',
    async ({ existing, strategy, expected, overwriteIds: expectedOverwriteIds }) => {
      let instance: ReturnType<typeof useFileActionsRestore>
      let space: SpaceResource
      const { mocks } = getWrapper({
        setup: (i, { space: s }) => {
          instance = i
          space = s
        }
      })
      mocks.$clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>(),
        children: existing.map((name) => mock<Resource>({ name }))
      })
      const resolveFileExists = vi
        .spyOn(ConflictDialog.prototype, 'resolveFileExists')
        .mockResolvedValue({ strategy, doForAllConflicts: false })
      onTestFinished(() => resolveFileExists.mockRestore())
      const resources = [
        { id: '1', path: '/file.txt', name: 'file.txt' },
        { id: '2', path: '/file.txt', name: 'file.txt' }
      ] as TrashResource[]

      unref(instance.actions)[0].handler({ space, resources })
      await flushPromises()

      expect(resolveFileExists).toHaveBeenCalledTimes(strategy === undefined ? 0 : 1)
      const { startWorker } = useRestoreWorker()
      const [{ resources: restored, overwriteIds }] = vi.mocked(startWorker).mock.calls[0]
      expect(restored.map(({ path }) => path)).toEqual(expected)
      expect(overwriteIds).toEqual(expectedOverwriteIds)
    }
  )

  it('should skip a duplicate within resources when its original is skipped', async () => {
    let instance: ReturnType<typeof useFileActionsRestore>
    let space: SpaceResource
    const { mocks } = getWrapper({
      setup: (i, { space: s }) => {
        instance = i
        space = s
      }
    })
    mocks.$clientService.webdav.listFiles.mockResolvedValue({
      resource: mock<Resource>(),
      children: [mock<Resource>({ name: 'file.txt' })]
    })
    const resolveFileExists = vi
      .spyOn(ConflictDialog.prototype, 'resolveFileExists')
      .mockResolvedValue({ strategy: ResolveStrategy.SKIP, doForAllConflicts: false })
    onTestFinished(() => resolveFileExists.mockRestore())
    const resources = [
      { id: '1', path: '/file.txt', name: 'file.txt' },
      { id: '2', path: '/file.txt', name: 'file.txt' }
    ] as TrashResource[]

    unref(instance.actions)[0].handler({ space, resources })
    await flushPromises()

    expect(useRestoreWorker().startWorker).not.toHaveBeenCalled()
    expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
  })

  it.each([
    { description: 'the first dialog', answers: [] },
    {
      description: 'a later dialog after "Replace"',
      answers: [{ strategy: ResolveStrategy.REPLACE, doForAllConflicts: false }]
    },
    {
      description: 'a later dialog after "Keep both"',
      answers: [{ strategy: ResolveStrategy.KEEP_BOTH, doForAllConflicts: false }]
    }
  ])('should restore nothing when $description is closed', async ({ answers }) => {
    let instance: ReturnType<typeof useFileActionsRestore>
    let space: SpaceResource
    const { mocks } = getWrapper({
      setup: (i, { space: s }) => {
        instance = i
        space = s
      }
    })
    mocks.$clientService.webdav.listFiles.mockResolvedValue({
      resource: mock<Resource>(),
      children: [mock<Resource>({ name: 'a.txt' }), mock<Resource>({ name: 'b.txt' })]
    })
    const resolveFileExists = vi.spyOn(ConflictDialog.prototype, 'resolveFileExists')
    for (const answer of answers) {
      resolveFileExists.mockResolvedValueOnce(answer)
    }
    resolveFileExists.mockResolvedValueOnce({
      strategy: ResolveStrategy.CANCEL,
      doForAllConflicts: false
    })
    onTestFinished(() => resolveFileExists.mockRestore())
    const resources = [
      { id: '1', path: '/a.txt', name: 'a.txt' },
      { id: '2', path: '/b.txt', name: 'b.txt' },
      { id: '3', path: '/c.txt', name: 'c.txt' }
    ] as TrashResource[]

    unref(instance.actions)[0].handler({ space, resources })
    await flushPromises()

    expect(resolveFileExists).toHaveBeenCalledTimes(answers.length + 1)
    expect(useRestoreWorker().startWorker).not.toHaveBeenCalled()
  })

  it('should name the type of the existing resource in the conflict dialog', async () => {
    let instance: ReturnType<typeof useFileActionsRestore>
    let space: SpaceResource
    const { mocks } = getWrapper({
      setup: (i, { space: s }) => {
        instance = i
        space = s
      }
    })
    mocks.$clientService.webdav.listFiles.mockResolvedValue({
      resource: mock<Resource>(),
      children: [mock<Resource>({ name: 'dup', isFolder: true })]
    })
    const resource = { id: '1', path: '/dup', name: 'dup', type: 'file' } as TrashResource

    unref(instance.actions)[0].handler({ space, resources: [resource] })
    await flushPromises()

    const { dispatchModal } = useModals()
    expect(dispatchModal).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Folder already exists' })
    )
  })

  it('should show a close button but no cancel button in the conflict dialog', async () => {
    let instance: ReturnType<typeof useFileActionsRestore>
    let space: SpaceResource
    const { mocks } = getWrapper({
      setup: (i, { space: s }) => {
        instance = i
        space = s
      }
    })
    mocks.$clientService.webdav.listFiles.mockResolvedValue({
      resource: mock<Resource>(),
      children: [mock<Resource>({ name: 'dup', isFolder: false })]
    })
    const resource = { id: '1', path: '/dup', name: 'dup', type: 'file' } as TrashResource

    unref(instance.actions)[0].handler({ space, resources: [resource] })
    await flushPromises()

    const { dispatchModal } = useModals()
    const [options] = vi.mocked(dispatchModal).mock.calls[0]
    expect(options.hideCancelButton).toBeFalsy()
    expect(options.showCancelAction).toBeFalsy()
  })

  it('should not restore a copy whose name is too long for a vault', async () => {
    let instance: ReturnType<typeof useFileActionsRestore>
    let space: SpaceResource
    const { mocks } = getWrapper({
      setup: (i, { space: s }) => {
        instance = i
        space = s
      }
    })
    mocks.$clientService.webdav.listFiles.mockResolvedValue({
      resource: mock<Resource>(),
      children: [mock<Resource>({ name: 'dup' })]
    })
    vi.spyOn(ConflictDialog.prototype, 'resolveFileExists').mockResolvedValueOnce({
      strategy: ResolveStrategy.KEEP_BOTH,
      doForAllConflicts: false
    })
    vi.mocked(getVaultNameMaxBytes).mockReturnValueOnce('dup'.length)
    const resource = { id: '1', path: '/dup', name: 'dup', type: 'file' } as TrashResource

    unref(instance.actions)[0].handler({ space, resources: [resource] })
    await flushPromises()

    const { showErrorMessage } = useMessages()
    expect(showErrorMessage).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Name too long for an encrypted folder' })
    )
    expect(useRestoreWorker().startWorker).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'Photos 2026.01', type: 'folder', expected: '/Photos 2026.01 (1)' },
    { name: 'notes.txt', type: 'file', expected: '/notes (1).txt' },
    { name: 'x.vault', type: 'folder', vaultRoot: '/x.vault', expected: '/x (1).vault' }
  ])(
    'should put the counter of a kept copy of "$name" before the extension only if it has one',
    async ({ name, type, vaultRoot, expected }) => {
      let instance: ReturnType<typeof useFileActionsRestore>
      let space: SpaceResource
      const { mocks } = getWrapper({
        setup: (i, { space: s }) => {
          instance = i
          space = s
        }
      })
      if (vaultRoot) {
        vi.mocked(getVaultClaim).mockReturnValue({ vaultRoot, encryptsNames: true } as VaultClaim)
      }
      mocks.$clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>(),
        children: [mock<Resource>({ name })]
      })
      const resolveFileExists = vi
        .spyOn(ConflictDialog.prototype, 'resolveFileExists')
        .mockResolvedValue({ strategy: ResolveStrategy.KEEP_BOTH, doForAllConflicts: false })
      onTestFinished(() => resolveFileExists.mockRestore())
      const resource = {
        id: '1',
        path: `/${name}`,
        name,
        type,
        isFolder: type === 'folder'
      } as TrashResource

      unref(instance.actions)[0].handler({ space, resources: [resource] })
      await flushPromises()

      const [{ resources: restored }] = vi.mocked(useRestoreWorker().startWorker).mock.calls[0]
      expect(restored.map(({ path }) => path)).toEqual([expected])
    }
  )

  it('should find conflict by the encrypted path of a locked vault resource', async () => {
    const { instance, mocks } = getWrapper()
    const { space, $clientService: clientService } = mocks
    clientService.webdav.listFiles.mockResolvedValue({
      resource: mock<Resource>(),
      children: [mock<Resource>({ name: 'enc' })]
    })
    const resource = { id: '1', path: '/my.vault/enc', name: 'file.txt' } as TrashResource
    const { conflicts } = await instance.collectConflicts(space, [resource])

    expect(conflicts).toContain(resource)
  })

  describe('vault conflicts', () => {
    const vaultClaim = { vaultRoot: '/my.vault', encryptsNames: true } as VaultClaim
    const fileA = { id: 'a', path: '/a.txt', name: 'a.txt', type: 'file' } as TrashResource
    const fileB = { id: 'b', path: '/b.txt', name: 'b.txt', type: 'file' } as TrashResource
    const vaultFile = {
      id: 'v',
      path: '/my.vault/enc',
      name: 'file.txt',
      type: 'file'
    } as TrashResource

    async function restore(
      resources: TrashResource[],
      { locked = true, claim = vaultClaim }: { locked?: boolean; claim?: VaultClaim } = {}
    ) {
      vi.mocked(getVaultClaim).mockImplementation((_registry, _space, path) =>
        path.startsWith(claim.vaultRoot) ? claim : null
      )
      vi.mocked(resolveVaultEngine).mockResolvedValue(locked ? null : mock<VaultEngine>())
      let instance: ReturnType<typeof useFileActionsRestore>
      let space: SpaceResource
      const { mocks } = getWrapper({
        setup: (i, { space: s }) => {
          instance = i
          space = s
        }
      })
      const childrenByPath: Record<string, Resource[]> = {
        '/': [
          mock<Resource>({ name: 'a.txt', isFolder: false }),
          mock<Resource>({ name: 'b.txt', isFolder: false }),
          mock<Resource>({ name: 'my.vault', isFolder: true })
        ],
        '/my.vault': [mock<Resource>({ name: 'enc', isFolder: true })]
      }
      mocks.$clientService.webdav.listFiles.mockImplementation((_space, { path }) =>
        Promise.resolve({ resource: mock<Resource>(), children: childrenByPath[path] })
      )

      void unref(instance.actions)[0].handler({ space, resources })
      await flushPromises()
    }

    function dialogAttrs(index: number) {
      const { dispatchModal } = useModals()
      return vi.mocked(dispatchModal).mock.calls[index][0].customComponentAttrs()
    }

    async function resolveDialog(index: number, resolveConflict: ResolveConflict) {
      const { callbackFn } = dialogAttrs(index) as {
        callbackFn: (resolveConflict: ResolveConflict) => void
      }
      callbackFn(resolveConflict)
      await flushPromises()
    }

    function restoredPaths() {
      const { startWorker } = useRestoreWorker()
      return vi.mocked(startWorker).mock.calls[0][0].resources.map(({ path }) => path)
    }

    it.each([
      { locked: true, hideKeepBoth: true },
      { locked: false, hideKeepBoth: false }
    ])(
      'sets "hideKeepBoth" to $hideKeepBoth if the vault is locked: $locked',
      async ({ locked, hideKeepBoth }) => {
        await restore([vaultFile], { locked })

        expect(dialogAttrs(0)).toEqual(expect.objectContaining({ hideKeepBoth }))
      }
    )

    it.each([
      {
        description: 'the vault root',
        resource: { ...vaultFile, path: '/my.vault' },
        claim: vaultClaim
      },
      {
        description: 'a vault without name encryption',
        resource: vaultFile,
        claim: { ...vaultClaim, encryptsNames: false }
      }
    ])('allows "Keep both" for $description', async ({ resource, claim }) => {
      await restore([resource as TrashResource], { claim })

      expect(dialogAttrs(0)).toEqual(expect.objectContaining({ hideKeepBoth: false }))
    })

    it('names the type of the existing resource in a locked vault', async () => {
      await restore([vaultFile])

      const { dispatchModal } = useModals()
      expect(dispatchModal).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Folder already exists' })
      )
    })

    it('asks again without "Keep both" for a locked vault conflict after "Keep both" for all', async () => {
      await restore([fileA, fileB, vaultFile])
      await resolveDialog(0, { strategy: ResolveStrategy.KEEP_BOTH, doForAllConflicts: true })

      const { dispatchModal } = useModals()
      expect(dispatchModal).toHaveBeenCalledTimes(2)
      expect(dialogAttrs(1)).toEqual(
        expect.objectContaining({ hideKeepBoth: true, conflictCount: 1 })
      )

      await resolveDialog(1, { strategy: ResolveStrategy.REPLACE, doForAllConflicts: false })

      const paths = restoredPaths()
      expect(paths).toHaveLength(3)
      expect(paths).toContain('/my.vault/enc')
      expect(paths).not.toContain('/a.txt')
      expect(paths).not.toContain('/b.txt')
    })

    it('does not restore a duplicate within resources in a locked vault', async () => {
      await restore([vaultFile, { ...vaultFile, id: 'v2' } as TrashResource])
      await resolveDialog(0, { strategy: ResolveStrategy.REPLACE, doForAllConflicts: false })

      const { dispatchModal } = useModals()
      expect(dispatchModal).toHaveBeenCalledTimes(1)
      const { showErrorMessage } = useMessages()
      expect(showErrorMessage).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Duplicate name in an encrypted folder' })
      )
      expect(restoredPaths()).toEqual(['/my.vault/enc'])
    })

    it('applies "Replace" for all to a locked vault conflict without asking again', async () => {
      await restore([fileA, vaultFile])
      await resolveDialog(0, { strategy: ResolveStrategy.REPLACE, doForAllConflicts: true })

      const { dispatchModal } = useModals()
      expect(dispatchModal).toHaveBeenCalledTimes(1)
      expect(restoredPaths()).toEqual(['/a.txt', '/my.vault/enc'])
    })
  })

  it.each([
    {
      description: 'a parent folder restored by the same batch',
      resources: [
        { id: '1', path: '/folder', name: 'folder', isFolder: true },
        { id: '2', path: '/folder/file.txt', name: 'file.txt' }
      ],
      expected: []
    },
    {
      description: 'a parent the batch only restores a file at',
      resources: [
        { id: '1', path: '/folder', name: 'folder' },
        { id: '2', path: '/folder/file.txt', name: 'file.txt' }
      ],
      expected: ['/folder']
    },
    {
      description: 'a parent outside of the batch',
      resources: [{ id: '1', path: '/folder/file.txt', name: 'file.txt' }],
      expected: ['/folder']
    }
  ])('should return missing folders for $description', async ({ resources, expected }) => {
    let instance: ReturnType<typeof useFileActionsRestore>
    let space: SpaceResource
    const { mocks } = getWrapper({
      setup: (i, { space: s }) => {
        instance = i
        space = s
      }
    })
    mocks.$clientService.webdav.listFiles.mockImplementation((_, { path }) =>
      path === '/folder'
        ? Promise.reject(new Error('not found'))
        : Promise.resolve({ resource: mock<Resource>(), children: [] })
    )

    const { missingFolderPaths } = await instance.collectConflicts(
      space,
      resources as TrashResource[]
    )

    expect(missingFolderPaths).toEqual(expected)
  })

  it.each([
    {
      description: 'no resources without conflicts',
      strategy: undefined,
      existing: {},
      resources: [
        { id: '1', path: '/folder', name: 'folder', isFolder: true },
        { id: '2', path: '/folder/file.txt', name: 'file.txt' }
      ],
      expected: []
    },
    {
      description: 'only a replaced folder, not its children in the batch',
      strategy: ResolveStrategy.REPLACE,
      existing: { '/': ['folder'], '/folder': [] },
      resources: [
        { id: '1', path: '/folder', name: 'folder', isFolder: true },
        { id: '2', path: '/folder/file.txt', name: 'file.txt' }
      ],
      expected: ['1']
    }
  ])('should overwrite $description', async ({ strategy, existing, resources, expected }) => {
    let instance: ReturnType<typeof useFileActionsRestore>
    let space: SpaceResource
    const { mocks } = getWrapper({
      setup: (i, { space: s }) => {
        instance = i
        space = s
      }
    })
    const existingByPath: Record<string, string[]> = { '/': [], ...existing }
    mocks.$clientService.webdav.listFiles.mockImplementation((_, { path }) =>
      path in existingByPath
        ? Promise.resolve({
            resource: mock<Resource>(),
            children: existingByPath[path].map((name) => mock<Resource>({ name }))
          })
        : Promise.reject(new Error('not found'))
    )
    if (strategy) {
      vi.spyOn(ConflictDialog.prototype, 'resolveFileExists').mockResolvedValueOnce({
        strategy,
        doForAllConflicts: false
      })
    }

    unref(instance.actions)[0].handler({ space, resources: resources as TrashResource[] })
    await flushPromises()

    const { startWorker } = useRestoreWorker()
    expect(vi.mocked(startWorker).mock.calls[0][0].overwriteIds).toEqual(expected)
  })

  it('should add files without conflict to resolved resources', async () => {
    const { instance, mocks } = getWrapper()
    const { space } = mocks
    const resource = { id: '1', path: '1', name: '1' } as TrashResource
    const { resolvedResources } = await instance.collectConflicts(space, [resource])

    expect(resolvedResources).toContain(resource)
  })

  describe('items restored elsewhere already', () => {
    const fileA = { id: 'a', path: '/a.txt', name: 'a.txt' } as TrashResource
    const fileB = { id: 'b', path: '/b.txt', name: 'b.txt' } as TrashResource
    const fileC = { id: 'c', path: '/c.txt', name: 'c.txt' } as TrashResource

    async function restore(resources: TrashResource[], existing: Partial<Resource>[]) {
      let instance: ReturnType<typeof useFileActionsRestore>
      let space: SpaceResource
      const { mocks } = getWrapper({
        setup: (i, { space: s }) => {
          instance = i
          space = s
        }
      })
      mocks.$clientService.webdav.listFiles.mockResolvedValue({
        resource: mock<Resource>(),
        children: existing.map((resource) => mock<Resource>(resource))
      })
      const resourcesStore = useResourcesStore()
      resourcesStore.selectedIds = [...resources.map(({ id }) => id), 'other']

      unref(instance.actions)[0].handler({ space, resources })
      await flushPromises()
      return mocks
    }

    it('does not restore an item that has been restored already', async () => {
      const mocks = await restore([fileA], [{ id: 'storage$space!a', name: 'a.txt' }])

      expect(useModals().dispatchModal).not.toHaveBeenCalled()
      expect(useRestoreWorker().startWorker).not.toHaveBeenCalled()
      const { removeResources, setSelection } = useResourcesStore()
      expect(removeResources).toHaveBeenCalledWith([fileA])
      expect(setSelection).toHaveBeenCalledWith(['other'])
      expect(useMessages().showErrorMessage).toHaveBeenCalledWith({
        title: '»a.txt« is no longer in the trash bin'
      })
      expect(mocks.$clientService.webdav.listFiles).not.toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ isTrash: true })
      )
    })

    it('asks about a conflict with another resource of the same name', async () => {
      await restore([fileA], [{ id: 'storage$space!other', name: 'a.txt' }])

      expect(useModals().dispatchModal).toHaveBeenCalledTimes(1)
      expect(useResourcesStore().removeResources).not.toHaveBeenCalled()
      expect(useMessages().showErrorMessage).not.toHaveBeenCalled()
    })

    it('restores the items that have not been restored already', async () => {
      await restore(
        [fileA, fileB, fileC],
        [
          { id: 'storage$space!a', name: 'a.txt' },
          { id: 'storage$space!c', name: 'c.txt' }
        ]
      )

      expect(useModals().dispatchModal).not.toHaveBeenCalled()
      const { startWorker } = useRestoreWorker()
      expect(vi.mocked(startWorker).mock.calls[0][0].resources).toEqual([fileB])
      const { removeResources, setSelection } = useResourcesStore()
      expect(removeResources).toHaveBeenCalledWith([fileA, fileC])
      expect(setSelection).toHaveBeenCalledWith(['b', 'other'])
      expect(useMessages().showErrorMessage).toHaveBeenCalledWith({
        title: '2 items are no longer in the trash bin'
      })
    })
  })
})

function getWrapper({
  driveType = 'personal',
  restoreResult = { successful: [], failed: [] },
  onRestoreComplete,
  setup
}: {
  driveType?: string
  onRestoreComplete?: (result: FileActionOptions) => void | Promise<void>
  restoreResult?: {
    successful: TrashResource[]
    failed: { resource: TrashResource; error: HttpError }[]
  }
  setup?: (
    instance: ReturnType<typeof useFileActionsRestore>,
    {
      space
    }: {
      space: SpaceResource
      router: ReturnType<typeof defaultComponentMocks>['$router']
      clientService: ReturnType<typeof defaultComponentMocks>['$clientService']
    }
  ) => void
} = {}) {
  vi.mocked(useRestoreWorker).mockReturnValue({
    startWorker: vi.fn().mockImplementation((_, callback) => {
      callback(restoreResult)
    })
  })

  const mocks = {
    ...defaultComponentMocks({
      currentRoute: mock<RouteLocation>({
        name: 'files-trash-generic'
      })
    }),
    space: mock<ProjectSpaceResource>({ driveType })
  }
  mocks.$clientService.webdav.listFiles.mockImplementation(() => {
    return Promise.resolve({ resource: mock<Resource>(), children: [] })
  })
  mocks.$clientService.graphAuthenticated.drives.getDrive.mockResolvedValue(mock<SpaceResource>())

  let instance: ReturnType<typeof useFileActionsRestore>
  const wrapper = getComposableWrapper(
    () => {
      instance = useFileActionsRestore({ onRestoreComplete })
      setup?.(instance, {
        space: mocks.space,
        router: mocks.$router,
        clientService: mocks.$clientService
      })
    },
    {
      mocks,
      provide: mocks
    }
  )
  return { wrapper, instance, mocks }
}
