import {
  ResolveConflict,
  ResolveStrategy,
  ResourceTransfer,
  TransferType,
  type TransferData,
  resolveFileNameDuplicate
} from '../../../../../src/helpers/resource/conflictHandling'
import { mock, mockDeep, mockReset } from 'vitest-mock-extended'
import {
  buildPublicSpaceResource,
  buildSpace,
  HttpError,
  Resource,
  SpaceResource
} from '@opencloud-eu/web-client'
import { ListFilesResult } from '@opencloud-eu/web-client/webdav'
import { Drive } from '@opencloud-eu/web-client/graph/generated'
import { createTestingPinia } from '@opencloud-eu/web-test-helpers'
import { ClientService } from '../../../../../src/services'
import { computed } from 'vue'
import { createGettext } from 'vue3-gettext'
import { Action, useMessages } from '../../../../../src/composables'

const clientServiceMock = mockDeep<ClientService>()
let resourcesToMove: Resource[]
let sourceSpace: SpaceResource
let targetSpace: SpaceResource
let targetFolder: Resource

describe('resourcesTransfer', () => {
  beforeEach(() => {
    createTestingPinia()
    mockReset(clientServiceMock)
    resourcesToMove = [
      {
        id: 'a',
        name: 'a',
        path: '/a',
        type: 'folder'
      },
      {
        id: 'b',
        name: 'b',
        path: '/b'
      }
    ]
    const spaceOptions = {
      id: 'c42c9504-2c19-44fd-87cc-b4fc20ecbb54'
    } as unknown as Drive
    sourceSpace = buildSpace(spaceOptions)
    targetSpace = buildSpace(spaceOptions)
    targetFolder = {
      id: 'target',
      path: '/target',
      webDavPath: '/target'
    }
  })
  it.each([
    { name: 'a', extension: '', expectName: 'a (1)' },
    { name: 'a', extension: '', expectName: 'a (2)', existing: [{ name: 'a (1)' }] },
    { name: 'a (1)', extension: '', expectName: 'a (1) (1)' },
    { name: 'b.png', extension: 'png', expectName: 'b (1).png' },
    { name: 'b.png', extension: 'png', expectName: 'b (2).png', existing: [{ name: 'b (1).png' }] },
    { name: '.env', extension: 'env', expectName: '.env (1)' },
    { name: '.env', extension: 'env', expectName: '.env (2)', existing: [{ name: '.env (1)' }] },
    { name: '.config.json', extension: 'json', expectName: '.config (1).json' },
    { name: 'b.md', extension: 'png', expectName: 'b.md (1)' }
  ])('should name duplicate file correctly', (dataSet) => {
    const existing = dataSet.existing ? [...resourcesToMove, ...dataSet.existing] : resourcesToMove
    const result = resolveFileNameDuplicate(dataSet.name, dataSet.extension, existing as Resource[])
    expect(result).toEqual(dataSet.expectName)
  })

  it('should prevent recursive paste', async () => {
    const resourcesTransfer = new ResourceTransfer(
      sourceSpace,
      resourcesToMove,
      targetSpace,
      resourcesToMove[0],
      computed(() => mock<Resource>()),
      clientServiceMock,
      vi.fn(),
      vi.fn()
    )
    const result = await resourcesTransfer.getTransferData(TransferType.COPY)
    expect(result.length).toBe(0)
  })

  it.each([
    { targetPath: '/a/b', expected: true },
    { targetPath: '/a/b/c', expected: true },
    { targetPath: '/ab', expected: false }
  ])('detects recursion for target "$targetPath"', ({ targetPath, expected }) => {
    const resourcesTransfer = new ResourceTransfer(
      sourceSpace,
      [resourcesToMove[0]],
      targetSpace,
      mock<Resource>({ path: targetPath }),
      computed(() => mock<Resource>()),
      clientServiceMock,
      vi.fn(),
      vi.fn()
    )
    expect(resourcesTransfer.hasRecursion()).toBe(expected)
  })

  it.each(['/', '/sub', '/sub/folder'])(
    'detects recursion when copying a share root into "%s"',
    (targetPath) => {
      const resourcesTransfer = new ResourceTransfer(
        sourceSpace,
        [mock<Resource>({ path: '/' })],
        targetSpace,
        mock<Resource>({ path: targetPath }),
        computed(() => mock<Resource>()),
        clientServiceMock,
        vi.fn(),
        vi.fn()
      )
      expect(resourcesTransfer.hasRecursion()).toBe(true)
    }
  )

  describe('showResultMessage', () => {
    it.each([
      { driveType: 'project', spaceName: 'Marketing' },
      { driveType: 'personal', spaceName: 'Personal' }
    ])(
      'names the $driveType target space when the quota is exceeded',
      ({ driveType, spaceName }) => {
        const $gettext = vi.fn((msg: string, params?: Record<string, string | number>) =>
          msg.replace(/%\{(\w+)\}/g, (_, key) => String(params?.[key]))
        )
        const resourcesTransfer = new ResourceTransfer(
          sourceSpace,
          resourcesToMove,
          mock<SpaceResource>({ driveType, name: 'Marketing' }),
          targetFolder,
          computed(() => mock<Resource>()),
          clientServiceMock,
          $gettext,
          vi.fn()
        )
        const error = new HttpError('', undefined, 507)

        resourcesTransfer.showResultMessage([{ resourceName: 'a', error }], [], TransferType.COPY)

        expect(useMessages().showErrorMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            desc: `There is not enough space left in »${spaceName}«.`
          })
        )
      }
    )
  })

  describe('copyMoveResource without conflicts', () => {
    it.each([TransferType.COPY, TransferType.MOVE])(
      'should copy / move files without renaming them if no conflicts exist',
      async (action: TransferType) => {
        const listFilesResult: ListFilesResult = {
          resource: {} as Resource,
          children: []
        }
        clientServiceMock.webdav.listFiles.mockReturnValueOnce(
          new Promise((resolve) => resolve(listFilesResult))
        )
        const resourcesTransfer = new ResourceTransfer(
          sourceSpace,
          resourcesToMove,
          targetSpace,
          targetFolder,
          computed(() => mock<Resource>()),
          clientServiceMock,
          vi.fn(),
          vi.fn()
        )
        const transferData = await resourcesTransfer.getTransferData(action)

        expect(transferData.length).toBe(resourcesToMove.length)

        for (let i = 0; i < resourcesToMove.length; i++) {
          const input = resourcesToMove[i]
          const output = transferData[i]
          expect(input.name).toBe(output.resource.name)
        }
      }
    )
  })
  it('keeps both with names that are not taken by other items of the same batch', async () => {
    const files = [
      { id: '1', name: 'a.txt', extension: 'txt', path: '/a.txt' },
      { id: '2', name: 'a (1).txt', extension: 'txt', path: '/a (1).txt' }
    ] as Resource[]
    clientServiceMock.webdav.listFiles.mockResolvedValueOnce({
      resource: targetFolder,
      children: [{ id: '3', name: 'a.txt', path: '/target/a.txt' } as Resource]
    })
    const resourcesTransfer = new ResourceTransfer(
      sourceSpace,
      files,
      targetSpace,
      targetFolder,
      computed(() => mock<Resource>()),
      clientServiceMock,
      vi.fn(),
      vi.fn()
    )
    resourcesTransfer.resolveAllConflicts = vi
      .fn()
      .mockResolvedValue([{ resource: files[0], strategy: ResolveStrategy.KEEP_BOTH }])

    const transferData = await resourcesTransfer.getTransferData(TransferType.COPY)

    expect(transferData.map(({ path }) => path)).toEqual(['/target/a (2).txt', '/target/a (1).txt'])
  })
  describe('getTransferData with conflicts', () => {
    const batchTargetFolder = { id: 'target', path: '/target', webDavPath: '/target' } as Resource
    const otherSpace = buildSpace({ id: 'other-space' } as unknown as Drive)

    function file(id: string, dir: string, name = 'report.txt') {
      return {
        id,
        name,
        extension: name.includes('.') ? name.split('.').pop() : '',
        path: `/${dir}/${name}`,
        type: 'file',
        isFolder: false
      } as Resource
    }

    function folder(id: string, dir: string, name = 'docs') {
      return {
        id,
        name,
        // like a built resource, folders get an extension from the name
        extension: name.includes('.') ? name.split('.').pop() : '',
        path: `/${dir}/${name}`,
        type: 'folder',
        isFolder: true
      } as Resource
    }

    function existing(name: string, isFolder = false) {
      return { id: `existing-${name}`, name, path: `/target/${name}`, isFolder } as Resource
    }

    function getResourceTransfer({
      resources,
      children = [],
      answers = [],
      source = sourceSpace,
      target = targetSpace
    }: {
      resources: Resource[]
      children?: Resource[]
      answers?: ResolveConflict[]
      source?: SpaceResource
      target?: SpaceResource
    }) {
      clientServiceMock.webdav.listFiles.mockResolvedValue({
        resource: batchTargetFolder,
        children
      })
      const resourceTransfer = new ResourceTransfer(
        source,
        resources,
        target,
        batchTargetFolder,
        computed(() => batchTargetFolder),
        clientServiceMock,
        vi.fn(),
        vi.fn()
      )
      const resolveFileExists = vi.fn()
      for (const answer of answers) {
        resolveFileExists.mockResolvedValueOnce(answer)
      }
      resourceTransfer.resolveFileExists = resolveFileExists
      resourceTransfer.resolveDoCopyInsteadOfMoveForSpaces = vi.fn().mockResolvedValue(true)
      return { resourceTransfer, resolveFileExists }
    }

    function expectUniquePaths(transferData: TransferData[]) {
      const paths = transferData.map(({ path }) => path)
      expect(new Set(paths).size).toBe(paths.length)
    }

    const keepBoth = { strategy: ResolveStrategy.KEEP_BOTH, doForAllConflicts: false }
    const keepBothForAll = { strategy: ResolveStrategy.KEEP_BOTH, doForAllConflicts: true }
    const skip = { strategy: ResolveStrategy.SKIP, doForAllConflicts: false }
    const skipForAll = { strategy: ResolveStrategy.SKIP, doForAllConflicts: true }
    const replace = { strategy: ResolveStrategy.REPLACE, doForAllConflicts: false }
    const replaceForAll = { strategy: ResolveStrategy.REPLACE, doForAllConflicts: true }
    const cancel = { strategy: ResolveStrategy.CANCEL, doForAllConflicts: false }

    describe('closing a conflict dialog', () => {
      it.each([TransferType.MOVE, TransferType.COPY])(
        'cancels the whole transfer when the first dialog is closed (transfer type %s)',
        async (transferType) => {
          const resources = [file('1', 'fa', 'a.txt'), file('2', 'fb', 'b.txt'), file('3', 'fc')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            children: [existing('b.txt'), existing('report.txt')],
            answers: [cancel]
          })

          const transferData = await resourceTransfer.getTransferData(transferType)

          expect(resolveFileExists).toHaveBeenCalledTimes(1)
          expect(transferData).toEqual([])
        }
      )

      it.each([
        { label: 'keep both', answer: keepBoth },
        { label: 'replace', answer: replace },
        { label: 'skip', answer: skip }
      ])(
        'cancels the whole transfer when a later dialog is closed after answering "$label"',
        async ({ answer }) => {
          const resources = [file('1', 'fa', 'a.txt'), file('2', 'fb', 'b.txt'), file('3', 'fc')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            children: [existing('a.txt'), existing('b.txt'), existing('report.txt')],
            answers: [answer, cancel]
          })

          const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

          expect(resolveFileExists).toHaveBeenCalledTimes(2)
          expect(transferData).toEqual([])
        }
      )

      it.each([TransferType.MOVE, TransferType.COPY])(
        'cancels the whole transfer when the dialog of a clash inside the batch is closed (transfer type %s)',
        async (transferType) => {
          const resources = [file('1', 'fa'), file('2', 'fb'), file('3', 'fc')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            answers: [cancel]
          })

          const transferData = await resourceTransfer.getTransferData(transferType)

          expect(resolveFileExists).toHaveBeenCalledTimes(1)
          expect(transferData).toEqual([])
        }
      )

      it('cancels the whole transfer when the dialog asked again despite "apply to all" is closed', async () => {
        const resources = [file('1', 'fa'), file('2', 'fb'), file('3', 'fc', 'a.txt')]
        const { resourceTransfer, resolveFileExists } = getResourceTransfer({
          resources,
          children: [existing('report.txt'), existing('a.txt')],
          answers: [replaceForAll, cancel]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(resolveFileExists).toHaveBeenCalledTimes(2)
        expect(transferData).toEqual([])
      })

      it('cancels the whole transfer when a dialog is closed during a move across spaces', async () => {
        const resources = [file('1', 'fa'), file('2', 'fb', 'b.txt')]
        const { resourceTransfer } = getResourceTransfer({
          resources,
          source: otherSpace,
          children: [existing('report.txt')],
          answers: [cancel]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(transferData).toEqual([])
      })

      it('cancels the whole transfer when a dialog is closed while copying into the same folder', async () => {
        const resources = [file('1', 'target', 'a.txt'), file('2', 'target', 'b.txt')]
        const { resourceTransfer, resolveFileExists } = getResourceTransfer({
          resources,
          children: [existing('a.txt'), existing('b.txt')],
          answers: [keepBoth, cancel]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.COPY)

        expect(resolveFileExists).toHaveBeenCalledTimes(2)
        expect(transferData).toEqual([])
      })
    })

    describe('items of the same batch with the same name', () => {
      it.each([TransferType.MOVE, TransferType.COPY])(
        'asks for the second of two files with the same name and keeps both (transfer type %s)',
        async (transferType) => {
          const resources = [file('1', 'fa'), file('2', 'fb')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            answers: [keepBoth]
          })

          const transferData = await resourceTransfer.getTransferData(transferType)

          expect(resolveFileExists).toHaveBeenCalledExactlyOnceWith(
            resources[1],
            1,
            false,
            false,
            false,
            false,
            true
          )
          expect(
            transferData.map(({ resource, path, overwrite }) => [resource.id, path, overwrite])
          ).toEqual([
            ['1', '/target/report.txt', false],
            ['2', '/target/report (1).txt', false]
          ])
          expect(transferData.map(({ resource }) => resource.name)).toEqual([
            'report.txt',
            'report (1).txt'
          ])
          expect(transferData.every((data) => data.transferType === transferType)).toBe(true)
          // the selected resources themselves are not renamed
          expect(resources.map(({ name }) => name)).toEqual(['report.txt', 'report.txt'])
        }
      )

      it.each([TransferType.MOVE, TransferType.COPY])(
        'keeps both folders with the same name (transfer type %s)',
        async (transferType) => {
          const resources = [folder('1', 'fa'), folder('2', 'fb')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            answers: [keepBoth]
          })

          const transferData = await resourceTransfer.getTransferData(transferType)

          expect(resolveFileExists).toHaveBeenCalledExactlyOnceWith(
            resources[1],
            1,
            false,
            false,
            true,
            false,
            true
          )
          expect(transferData.map(({ path }) => path)).toEqual(['/target/docs', '/target/docs (1)'])
        }
      )

      it('keeps a file and a folder with the same name', async () => {
        const resources = [folder('1', 'fa', 'x'), file('2', 'fb', 'x')]
        const { resourceTransfer } = getResourceTransfer({ resources, answers: [keepBoth] })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(transferData.map(({ path }) => path)).toEqual(['/target/x', '/target/x (1)'])
      })

      it('puts the counter of kept folders at the end of names with a dot', async () => {
        const resources = [
          folder('1', 'src', 'Photos 2026.01'),
          folder('2', 'src', 'my.folder.v1.2'),
          file('3', 'src', 'notes.txt')
        ]
        const { resourceTransfer } = getResourceTransfer({
          resources,
          children: [
            existing('Photos 2026.01', true),
            existing('my.folder.v1.2', true),
            existing('notes.txt')
          ],
          answers: [keepBothForAll]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.COPY)

        expect(transferData.map(({ path }) => path)).toEqual([
          '/target/Photos 2026.01 (1)',
          '/target/my.folder.v1.2 (1)',
          '/target/notes (1).txt'
        ])
      })

      it('gives three files with the same name different names', async () => {
        const resources = [file('1', 'fa'), file('2', 'fb'), file('3', 'fc')]
        const { resourceTransfer, resolveFileExists } = getResourceTransfer({
          resources,
          answers: [keepBoth, keepBoth]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(resolveFileExists.mock.calls.map(([resource, count]) => [resource, count])).toEqual([
          [resources[1], 2],
          [resources[2], 1]
        ])
        expect(transferData.map(({ path }) => path)).toEqual([
          '/target/report.txt',
          '/target/report (1).txt',
          '/target/report (2).txt'
        ])
      })

      it('does not take names of existing items for kept files', async () => {
        const resources = [file('1', 'fa'), file('2', 'fb'), file('3', 'fc')]
        const { resourceTransfer } = getResourceTransfer({
          resources,
          children: [existing('report (1).txt')],
          answers: [keepBoth, keepBoth]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.COPY)

        expect(transferData.map(({ path }) => path)).toEqual([
          '/target/report.txt',
          '/target/report (2).txt',
          '/target/report (3).txt'
        ])
      })

      it('does not take names of other items of the batch for kept files', async () => {
        const resources = [file('1', 'fa'), file('2', 'fb'), file('3', 'fc', 'report (1).txt')]
        const { resourceTransfer, resolveFileExists } = getResourceTransfer({
          resources,
          answers: [keepBoth]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(resolveFileExists).toHaveBeenCalledTimes(1)
        expect(transferData.map(({ path }) => path)).toEqual([
          '/target/report.txt',
          '/target/report (2).txt',
          '/target/report (1).txt'
        ])
      })

      it('skips the second file with the same name', async () => {
        const resources = [file('1', 'fa'), file('2', 'fb')]
        const { resourceTransfer } = getResourceTransfer({ resources, answers: [skip] })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(transferData.map(({ resource, path }) => [resource.id, path])).toEqual([
          ['1', '/target/report.txt']
        ])
      })

      it('keeps all files with the same name when keeping both is applied to all', async () => {
        const resources = [file('1', 'fa'), file('2', 'fb'), file('3', 'fc'), file('4', 'fd')]
        const { resourceTransfer, resolveFileExists } = getResourceTransfer({
          resources,
          answers: [keepBothForAll]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(resolveFileExists).toHaveBeenCalledTimes(1)
        expect(transferData.map(({ path }) => path)).toEqual([
          '/target/report.txt',
          '/target/report (1).txt',
          '/target/report (2).txt',
          '/target/report (3).txt'
        ])
      })

      it('skips all following clashes when skipping is applied to all', async () => {
        const resources = [
          file('1', 'fa'),
          file('2', 'fb'),
          file('3', 'fc'),
          file('4', 'fd', 'a.txt')
        ]
        const { resourceTransfer, resolveFileExists } = getResourceTransfer({
          resources,
          children: [existing('a.txt')],
          answers: [skipForAll]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(resolveFileExists).toHaveBeenCalledTimes(1)
        expect(transferData.map(({ path }) => path)).toEqual(['/target/report.txt'])
      })

      describe('combined with an existing item of the same name', () => {
        it('keeps the second file when the first one replaces the existing item', async () => {
          const resources = [file('1', 'fa'), file('2', 'fb')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            children: [existing('report.txt')],
            answers: [replace, keepBoth]
          })

          const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

          expect(resolveFileExists.mock.calls.map((args) => args[6])).toEqual([false, true])
          expect(transferData.map(({ path, overwrite }) => [path, overwrite])).toEqual([
            ['/target/report.txt', true],
            ['/target/report (1).txt', false]
          ])
        })

        it('lets the second file replace the existing item when the first one is kept', async () => {
          const resources = [file('1', 'fa'), file('2', 'fb')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            children: [existing('report.txt')],
            answers: [keepBoth, replace]
          })

          const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

          expect(resolveFileExists.mock.calls.map((args) => args[6])).toEqual([false, false])
          expect(transferData.map(({ path, overwrite }) => [path, overwrite])).toEqual([
            ['/target/report (1).txt', false],
            ['/target/report.txt', true]
          ])
        })

        it('lets the second file replace the existing item when the first one is skipped', async () => {
          const resources = [file('1', 'fa'), file('2', 'fb')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            children: [existing('report.txt')],
            answers: [skip, replace]
          })

          const transferData = await resourceTransfer.getTransferData(TransferType.COPY)

          expect(resolveFileExists.mock.calls.map((args) => args[6])).toEqual([false, false])
          expect(
            transferData.map(({ resource, path, overwrite }) => [resource.id, path, overwrite])
          ).toEqual([['2', '/target/report.txt', true]])
        })

        it('keeps all files when keeping both is applied to all', async () => {
          const resources = [file('1', 'fa'), file('2', 'fb'), file('3', 'fc')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            children: [existing('report.txt'), existing('report (2).txt')],
            answers: [keepBothForAll]
          })

          const transferData = await resourceTransfer.getTransferData(TransferType.COPY)

          expect(resolveFileExists).toHaveBeenCalledTimes(1)
          expect(transferData.map(({ path }) => path)).toEqual([
            '/target/report (1).txt',
            '/target/report (3).txt',
            '/target/report (4).txt'
          ])
        })

        it('asks again without replacing when replacing is applied to all', async () => {
          const resources = [
            file('1', 'fa'),
            file('2', 'fb'),
            file('3', 'fc'),
            file('4', 'fd', 'a.txt')
          ]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            children: [existing('report.txt'), existing('a.txt')],
            answers: [replaceForAll, keepBoth, skip]
          })

          const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

          expect(
            resolveFileExists.mock.calls.map(([resource, count, , , , , hideReplace]) => [
              resource,
              count,
              hideReplace
            ])
          ).toEqual([
            [resources[0], 4, false],
            [resources[1], 3, true],
            [resources[2], 2, true]
          ])
          expect(
            transferData.map(({ resource, path, overwrite }) => [resource.id, path, overwrite])
          ).toEqual([
            ['1', '/target/report.txt', true],
            ['2', '/target/report (1).txt', false],
            ['4', '/target/a.txt', true]
          ])
        })

        it('keeps folders with the same name when the first one replaces the existing folder', async () => {
          const resources = [folder('1', 'fa'), folder('2', 'fb')]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            children: [existing('docs', true)],
            answers: [replace, keepBoth]
          })

          const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

          expect(resolveFileExists.mock.calls.map((args) => [args[4], args[6]])).toEqual([
            [true, false],
            [true, true]
          ])
          expect(transferData.map(({ path, overwrite }) => [path, overwrite])).toEqual([
            ['/target/docs', true],
            ['/target/docs (1)', false]
          ])
        })
      })

      it('copies files with the same name when moving them across spaces', async () => {
        const resources = [file('1', 'fa'), file('2', 'fb')]
        const { resourceTransfer } = getResourceTransfer({
          resources,
          source: otherSpace,
          answers: [keepBoth]
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(transferData.map(({ path, transferType }) => [path, transferType])).toEqual([
          ['/target/report.txt', TransferType.COPY],
          ['/target/report (1).txt', TransferType.COPY]
        ])
      })

      it('moves files into another space of the same storage provider without asking', async () => {
        const resources = [file('1', 'fa', 'a.txt')]
        const { resourceTransfer } = getResourceTransfer({
          resources,
          source: buildSpace({ id: 'storage$personal' } as unknown as Drive),
          target: buildSpace({ id: 'storage$project' } as unknown as Drive)
        })

        const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

        expect(resourceTransfer.resolveDoCopyInsteadOfMoveForSpaces).not.toHaveBeenCalled()
        expect(transferData.map(({ path, transferType }) => [path, transferType])).toEqual([
          ['/target/a.txt', TransferType.MOVE]
        ])
      })

      describe('moving shared items into another space', () => {
        const personal = buildSpace({ id: 'storage$personal' } as unknown as Drive)
        const project = buildSpace({ id: 'storage$project' } as unknown as Drive)
        const shared = { ...file('1', 'fa', 'a.txt'), shareTypes: [0] } as Resource
        const notShared = { ...file('2', 'fb', 'b.txt'), shareTypes: [] } as Resource

        function getSharedTransfer({
          resources = [shared, notShared],
          target = project,
          children = [],
          confirmed = true
        }: {
          resources?: Resource[]
          target?: SpaceResource
          children?: Resource[]
          confirmed?: boolean
        } = {}) {
          const { resourceTransfer } = getResourceTransfer({
            resources,
            children,
            source: personal,
            target
          })
          resourceTransfer.resolveMoveRemovingShares = vi.fn().mockResolvedValue(confirmed)
          return resourceTransfer
        }

        it('asks before removing the shares and links of the shared items', async () => {
          const resourceTransfer = getSharedTransfer()

          const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

          expect(resourceTransfer.resolveMoveRemovingShares).toHaveBeenCalledExactlyOnceWith([
            shared
          ])
          expect(transferData).toHaveLength(2)
        })
        it('moves nothing if the user does not confirm', async () => {
          const resourceTransfer = getSharedTransfer({ confirmed: false })

          expect(await resourceTransfer.getTransferData(TransferType.MOVE)).toEqual([])
        })
        it('does not ask for items without shares or links', async () => {
          const resourceTransfer = getSharedTransfer({ resources: [notShared] })

          await resourceTransfer.getTransferData(TransferType.MOVE)

          expect(resourceTransfer.resolveMoveRemovingShares).not.toHaveBeenCalled()
        })
        it.each([
          { name: 'within the space', type: TransferType.MOVE, target: personal },
          { name: 'when copying', type: TransferType.COPY, target: project }
        ])('does not ask $name', async ({ type, target }) => {
          const resourceTransfer = getSharedTransfer({ target })

          await resourceTransfer.getTransferData(type)

          expect(resourceTransfer.resolveMoveRemovingShares).not.toHaveBeenCalled()
        })
        it('does not ask for shared items that get skipped', async () => {
          const resourceTransfer = getSharedTransfer({
            resources: [shared],
            children: [existing('a.txt')]
          })
          resourceTransfer.resolveFileExists = vi.fn().mockResolvedValue(skip)

          expect(await resourceTransfer.getTransferData(TransferType.MOVE)).toEqual([])
          expect(resourceTransfer.resolveMoveRemovingShares).not.toHaveBeenCalled()
        })
      })

      const choices = { keepBoth, keepBothForAll, skip, skipForAll, replace, replaceForAll }
      const choicePairs = Object.keys(choices).flatMap((first) =>
        Object.keys(choices).map((second) => ({ first, second }))
      )
      it.each(choicePairs)(
        'never transfers two items to the same path (answers: $first, then $second)',
        async (pair) => {
          const first = choices[pair.first as keyof typeof choices]
          const second = choices[pair.second as keyof typeof choices]
          const resources = [
            file('1', 'fa'),
            file('2', 'fb'),
            file('3', 'fc'),
            file('4', 'fd', 'report (1).txt'),
            folder('5', 'fa'),
            folder('6', 'fb')
          ]
          const { resourceTransfer, resolveFileExists } = getResourceTransfer({
            resources,
            children: [existing('report.txt'), existing('docs', true)]
          })
          // replacing is only answered where it is offered, otherwise keep both
          resolveFileExists.mockImplementation((...args: unknown[]) => {
            const answer = resolveFileExists.mock.calls.length === 1 ? first : second
            const hideReplace = args[6]
            if (hideReplace && answer.strategy === ResolveStrategy.REPLACE) {
              return Promise.resolve(keepBoth)
            }
            return Promise.resolve(answer)
          })

          const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

          expectUniquePaths(transferData)
          for (const { path, overwrite } of transferData) {
            if (overwrite) {
              // only existing items may be replaced, never other items of the batch
              expect(['/target/report.txt', '/target/docs']).toContain(path)
            }
          }
        }
      )

      describe('combined with an item of the batch that is already in the target folder', () => {
        // the listing of the target folder returns the same resource as a separate object
        function inTarget(id: string, name = 'report.txt') {
          const resource = file(id, 'target', name)
          return { resource, child: { ...resource } }
        }

        function expectNoOverwriteOfOtherSources(
          transferData: TransferData[],
          resources: Resource[]
        ) {
          for (const { resource, path, overwrite } of transferData) {
            if (!overwrite) {
              continue
            }
            const otherSources = resources.filter(({ id }) => id !== resource.id)
            expect(otherSources.map((r) => r.path)).not.toContain(path)
          }
        }

        it.each([TransferType.MOVE, TransferType.COPY])(
          'does not offer replacing the item of the batch when it comes later (transfer type %s)',
          async (transferType) => {
            const { resource: targetItem, child } = inTarget('t')
            const resources = [file('1', 'fa'), targetItem]
            const { resourceTransfer, resolveFileExists } = getResourceTransfer({
              resources,
              children: [child],
              answers: [keepBoth, keepBoth]
            })

            const transferData = await resourceTransfer.getTransferData(transferType)

            expect(
              resolveFileExists.mock.calls.map(([resource, , , , , , hideReplace]) => [
                resource,
                hideReplace
              ])
            ).toEqual([
              [resources[0], true],
              [resources[1], false]
            ])
            expect(
              transferData.map(({ resource, path, overwrite }) => [resource.id, path, overwrite])
            ).toEqual([
              ['1', '/target/report (1).txt', false],
              ['t', '/target/report (2).txt', false]
            ])
            expectNoOverwriteOfOtherSources(transferData, resources)
          }
        )

        it.each([TransferType.MOVE, TransferType.COPY])(
          'does not offer replacing the item of the batch when it comes first (transfer type %s)',
          async (transferType) => {
            const { resource: targetItem, child } = inTarget('t')
            const resources = [targetItem, file('1', 'fa')]
            const { resourceTransfer, resolveFileExists } = getResourceTransfer({
              resources,
              children: [child],
              answers: [skip, keepBoth]
            })

            const transferData = await resourceTransfer.getTransferData(transferType)

            expect(
              resolveFileExists.mock.calls.map(([resource, , , , , , hideReplace]) => [
                resource,
                hideReplace
              ])
            ).toEqual([
              [resources[0], false],
              [resources[1], true]
            ])
            expect(
              transferData.map(({ resource, path, overwrite }) => [resource.id, path, overwrite])
            ).toEqual([['1', '/target/report (1).txt', false]])
          }
        )

        it.each([TransferType.MOVE, TransferType.COPY])(
          'keeps the other file when the item of the batch is replaced by itself (transfer type %s)',
          async (transferType) => {
            const { resource: targetItem, child } = inTarget('t')
            const resources = [targetItem, file('1', 'fa')]
            const { resourceTransfer, resolveFileExists } = getResourceTransfer({
              resources,
              children: [child],
              answers: [replace, keepBoth]
            })

            const transferData = await resourceTransfer.getTransferData(transferType)

            expect(resolveFileExists.mock.calls.map((args) => args[6])).toEqual([false, true])
            // replacing an item by itself is a no-op and not transferred
            expect(
              transferData.map(({ resource, path, overwrite }) => [resource.id, path, overwrite])
            ).toEqual([['1', '/target/report (1).txt', false]])
          }
        )

        it.each([
          { order: 'later', ids: ['x', '1', 't'] },
          { order: 'first', ids: ['x', 't', '1'] }
        ])(
          'asks again without replacing when replacing is applied to all and the item of the batch comes $order',
          async ({ ids }) => {
            const { resource: targetItem, child } = inTarget('t')
            const byId: Record<string, Resource> = {
              x: file('x', 'fx', 'a.txt'),
              '1': file('1', 'fa'),
              t: targetItem
            }
            const resources = ids.map((id) => byId[id])
            const { resourceTransfer, resolveFileExists } = getResourceTransfer({
              resources,
              children: [existing('a.txt'), child],
              answers: [replaceForAll, keepBoth]
            })

            const transferData = await resourceTransfer.getTransferData(TransferType.MOVE)

            expect(
              resolveFileExists.mock.calls.map(([resource, , , , , , hideReplace]) => [
                resource.id,
                hideReplace
              ])
            ).toEqual([
              ['x', false],
              ['1', true]
            ])
            expect(
              transferData.map(({ resource, path, overwrite }) => [resource.id, path, overwrite])
            ).toEqual([
              ['x', '/target/a.txt', true],
              ['1', '/target/report (1).txt', false]
            ])
          }
        )

        it.each(
          choicePairs.flatMap((pair) =>
            ['first', 'middle'].flatMap((position) =>
              [TransferType.MOVE, TransferType.COPY].map((transferType) => ({
                ...pair,
                position,
                transferType
              }))
            )
          )
        )(
          'never replaces another item of the batch (answers: $first, then $second, item in the target folder: $position, transfer type $transferType)',
          async ({ position, transferType, ...pair }) => {
            const first = choices[pair.first as keyof typeof choices]
            const second = choices[pair.second as keyof typeof choices]
            const { resource: targetFile, child: targetFileChild } = inTarget('t')
            const targetFolderItem = folder('tf', 'target')
            const others = [
              file('1', 'fa'),
              file('2', 'fb'),
              file('4', 'fd', 'report (1).txt'),
              folder('5', 'fa')
            ]
            const resources =
              position === 'first'
                ? [targetFile, targetFolderItem, ...others]
                : [others[0], targetFile, others[1], others[2], others[3], targetFolderItem]
            const { resourceTransfer, resolveFileExists } = getResourceTransfer({
              resources,
              children: [targetFileChild, { ...targetFolderItem }]
            })
            resolveFileExists.mockImplementation((...args: unknown[]) => {
              const answer = resolveFileExists.mock.calls.length === 1 ? first : second
              const hideReplace = args[6]
              if (hideReplace && answer.strategy === ResolveStrategy.REPLACE) {
                return Promise.resolve(keepBoth)
              }
              return Promise.resolve(answer)
            })

            const transferData = await resourceTransfer.getTransferData(transferType)

            expectUniquePaths(transferData)
            expectNoOverwriteOfOtherSources(transferData, resources)
          }
        )
      })
    })
  })

  it('should show message if conflict exists', async () => {
    const targetFolderItems = [
      {
        id: 'a',
        path: '/target/a',
        webDavPath: '/target/a',
        name: '/target/a'
      }
    ]
    const resourcesTransfer = new ResourceTransfer(
      sourceSpace,
      resourcesToMove,
      targetSpace,
      resourcesToMove[0],
      computed(() => mock<Resource>()),
      clientServiceMock,
      vi.fn(),
      vi.fn()
    )
    resourcesTransfer.resolveFileExists = vi
      .fn()
      .mockImplementation(() => Promise.resolve({ strategy: 0 } as ResolveConflict))
    await resourcesTransfer.resolveAllConflicts(resourcesToMove, targetFolder, targetFolderItems)

    expect(resourcesTransfer.resolveFileExists).toHaveBeenCalled()
  })
  it('adds the given options to the success message', () => {
    const resourcesTransfer = new ResourceTransfer(
      sourceSpace,
      resourcesToMove,
      targetSpace,
      targetFolder,
      computed(() => mock<Resource>()),
      clientServiceMock,
      vi.fn(),
      vi.fn()
    )
    const actions = [mock<Action>()]
    const actionOptions = { space: sourceSpace }

    resourcesTransfer.showResultMessage([], resourcesToMove, TransferType.MOVE, {
      timeout: 7,
      actions,
      actionOptions
    })

    const { showMessage } = useMessages()
    expect(showMessage).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'success', timeout: 7, actions, actionOptions })
    )
  })
  describe('success message title', () => {
    const { $gettext, $ngettext } = createGettext({ translations: {}, silent: true })

    function getTitle({
      resources,
      transferType,
      folder = { id: 'target', name: 'hellofolder', path: '/hellofolder' } as Resource,
      space = targetSpace
    }: {
      resources: Resource[]
      transferType: TransferType
      folder?: Resource
      space?: SpaceResource
    }) {
      const resourcesTransfer = new ResourceTransfer(
        sourceSpace,
        resources,
        space,
        folder,
        computed(() => mock<Resource>()),
        clientServiceMock,
        $gettext,
        $ngettext
      )
      resourcesTransfer.showResultMessage([], resources, transferType)
      return vi.mocked(useMessages().showMessage).mock.calls[0][0].title
    }

    it.each([
      { count: 1, transferType: TransferType.MOVE, title: '»a« was moved to »hellofolder«' },
      { count: 1, transferType: TransferType.COPY, title: '»a« was copied to »hellofolder«' },
      { count: 2, transferType: TransferType.MOVE, title: '2 items were moved to »hellofolder«' },
      { count: 2, transferType: TransferType.COPY, title: '2 items were copied to »hellofolder«' }
    ])(
      'names the target folder ($count items, $transferType)',
      ({ count, transferType, title }) => {
        expect(getTitle({ resources: resourcesToMove.slice(0, count), transferType })).toBe(title)
      }
    )

    it.each(['', '/'])('names a space root target %s like the space', (path) => {
      const space = buildSpace({ id: 'space-2', name: 'Personal' } as Drive)
      const folder = { id: 'space-2', name: 'space-2', path } as Resource

      expect(
        getTitle({ resources: resourcesToMove, transferType: TransferType.MOVE, folder, space })
      ).toBe('2 items were moved to »Personal«')
    })

    it('names the root of a public link "Public link"', () => {
      const space = buildPublicSpaceResource({
        id: 'token',
        name: 'token',
        publicLinkType: 'public-link'
      })
      const folder = { id: 'token', name: 'token', path: '/' } as Resource

      expect(
        getTitle({
          resources: [resourcesToMove[1]],
          transferType: TransferType.COPY,
          folder,
          space
        })
      ).toBe('»b« was copied to »Public link«')
    })
  })
  it('should show error message if trying to overwrite parent', () => {
    const targetFolderItems = [
      {
        id: 'a',
        path: '/target/a',
        webDavPath: '/target/a',
        name: '/target/a'
      }
    ]
    const resourcesTransfer = new ResourceTransfer(
      sourceSpace,
      resourcesToMove,
      targetSpace,
      resourcesToMove[0],
      computed(() => mock<Resource>({ path: '/target/a' })),
      clientServiceMock,
      vi.fn(),
      vi.fn()
    )
    const namingClash = resourcesTransfer.isOverwritingParentFolder(
      resourcesToMove[0],
      targetFolder,
      targetFolderItems
    )
    const noNamingClash = resourcesTransfer.isOverwritingParentFolder(
      resourcesToMove[1],
      targetFolder,
      targetFolderItems
    )

    expect(namingClash).toBeTruthy()
    expect(noNamingClash).toBeFalsy()
  })

  describe('isOverwritingParentFolder', () => {
    function check({
      currentFolder,
      resource,
      target,
      targetItems,
      space = targetSpace,
      source = sourceSpace,
      currentFolderStorageId
    }: {
      currentFolder: string
      resource: string
      target: string
      targetItems: string[]
      space?: SpaceResource
      source?: SpaceResource
      currentFolderStorageId?: string
    }) {
      const folder = {
        id: resource,
        name: resource.split('/').pop(),
        path: resource,
        type: 'folder'
      }
      const transfer = new ResourceTransfer(
        source,
        [folder],
        space,
        { id: target, path: target, webDavPath: target },
        computed(() => ({ path: currentFolder, storageId: currentFolderStorageId }) as Resource),
        clientServiceMock,
        vi.fn(),
        vi.fn()
      )
      return transfer.isOverwritingParentFolder(
        folder,
        { id: target, path: target, webDavPath: target },
        targetItems.map((path) => ({ id: path, path, webDavPath: path }) as Resource)
      )
    }

    it('is false when the replaced folder is no ancestor of the current folder (#4663)', () => {
      expect(
        check({
          currentFolder: '/B/src/box',
          resource: '/B/src/box/X',
          target: '/B/src',
          targetItems: ['/B/src/X', '/B/src/box']
        })
      ).toBe(false)
    })
    it('is true when the replaced folder is the current folder', () => {
      expect(
        check({
          currentFolder: '/B/src/X',
          resource: '/B/src/X/X',
          target: '/B/src',
          targetItems: ['/B/src/X']
        })
      ).toBe(true)
    })
    it('is true when the replaced folder is an ancestor of the current folder', () => {
      expect(
        check({
          currentFolder: '/B/a/b/c',
          resource: '/B/a/b/c/a',
          target: '/B',
          targetItems: ['/B/a']
        })
      ).toBe(true)
    })
    it.each([
      { name: 'a folder', target: '/B', currentFolder: '/B/a/b', replaced: '/B/a' },
      { name: 'the space root', target: '/', currentFolder: '/a/b', replaced: '/a' }
    ])(
      'is true for a folder from elsewhere replacing an ancestor of the current folder in $name, e.g. dragged in a folder tree',
      ({ target, currentFolder, replaced }) => {
        expect(check({ currentFolder, resource: '/X/a', target, targetItems: [replaced] })).toBe(
          true
        )
      }
    )
    it('is false for a folder that only starts with the same name as an ancestor', () => {
      expect(
        check({
          currentFolder: '/B/ab/c',
          resource: '/B/ab/c/a',
          target: '/B',
          targetItems: ['/B/a', '/B/ab']
        })
      ).toBe(false)
    })
    it('is false when moving into another space', () => {
      expect(
        check({
          currentFolder: '/B/X',
          resource: '/B/X/X',
          target: '/B',
          targetItems: ['/B/X'],
          space: buildSpace({ id: 'other-space' } as unknown as Drive)
        })
      ).toBe(false)
    })

    const replaceAncestor = {
      currentFolder: '/a/b',
      resource: '/X/a',
      target: '/',
      targetItems: ['/a', '/X']
    }

    describe.each(['personal', 'project'])('in a %s space', (driveType) => {
      const space = buildSpace({ id: 'space-id', driveType } as Drive)

      it('is true when the current folder is in the target space', () => {
        expect(
          check({ ...replaceAncestor, space, source: space, currentFolderStorageId: 'space-id' })
        ).toBe(true)
      })
      it('is false when the current folder is in another space', () => {
        expect(
          check({
            ...replaceAncestor,
            space,
            source: space,
            currentFolderStorageId: 'other-space-id'
          })
        ).toBe(false)
      })
      it('is true when the current folder has no storage id', () => {
        expect(check({ ...replaceAncestor, space, source: space })).toBe(true)
      })
    })

    it('is true in a share space, whose id is no storage id of its resources', () => {
      const space = buildSpace({ id: 'share-id', driveType: 'share' } as Drive)
      expect(
        check({
          ...replaceAncestor,
          space,
          source: space,
          currentFolderStorageId: 'owner-space-id'
        })
      ).toBe(true)
    })
  })
})
