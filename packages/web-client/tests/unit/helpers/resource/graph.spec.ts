import {
  davPermissionsFromActions,
  buildResourceFromDriveItem,
  buildSearchResource
} from '../../../../src/helpers/resource/graph'
import { ShareTypes } from '../../../../src/helpers/share'
import type { SpaceResource } from '../../../../src/helpers/space'

// a manager's action list, taken verbatim from a running server
const managerActions = [
  'libre.graph/driveItem/permissions/create',
  'libre.graph/driveItem/children/create',
  'libre.graph/driveItem/standard/delete',
  'libre.graph/driveItem/path/read',
  'libre.graph/driveItem/quota/read',
  'libre.graph/driveItem/content/read',
  'libre.graph/driveItem/upload/create',
  'libre.graph/driveItem/permissions/read',
  'libre.graph/driveItem/children/read',
  'libre.graph/driveItem/versions/read',
  'libre.graph/driveItem/deleted/read',
  'libre.graph/driveItem/path/update',
  'libre.graph/driveItem/permissions/delete'
]

const space = {
  id: 'storage$space',
  webDavPath: '/dav/spaces/storage$space',
  owner: { id: 'alice', displayName: 'Alice' }
} as unknown as SpaceResource

describe('davPermissionsFromActions', () => {
  it('maps a manager to the full dav permission set', () => {
    const permissions = davPermissionsFromActions(managerActions)
    expect(permissions).toContain('R') // shareable
    expect(permissions).toContain('D') // deletable
    expect(permissions).toContain('N') // renameable
    expect(permissions).toContain('CK') // folder createable
    expect(permissions).not.toContain('X') // content is readable, so no secure view
  })

  it('marks an item without content read as secure view', () => {
    const permissions = davPermissionsFromActions(['libre.graph/driveItem/children/read'])
    expect(permissions).toContain('X')
  })

  it('handles an empty action list', () => {
    expect(davPermissionsFromActions([])).toBe('X')
    expect(davPermissionsFromActions(undefined)).toBe('X')
  })
})

describe('buildResourceFromDriveItem', () => {
  it('builds a folder resource with working capability checks', () => {
    const r = buildResourceFromDriveItem(
      {
        id: 'storage$space!folder',
        name: 'music',
        size: 0,
        eTag: '"abc"',
        folder: {},
        lastModifiedDateTime: '2026-09-01T12:00:00Z',
        parentReference: { id: 'storage$space!root' },
        '@libre.graph.permissions.actions.allowedValues': managerActions
      } as any,
      space
    )

    expect(r.isFolder).toBe(true)
    expect(r.name).toBe('music')
    expect(r.path).toBe('/music')
    expect(r.canUpload({})).toBe(true)
    expect(r.canBeDeleted()).toBe(true)
    expect(r.canRename()).toBe(true)
    expect(r.canDownload()).toBe(true)
    expect(r.storageId).toBe('storage$space')
    expect(r.owner).toEqual({ id: 'alice', displayName: 'Alice' })
  })

  it('treats a drive root as a folder, it carries neither facet', () => {
    const r = buildResourceFromDriveItem(
      {
        id: 'storage$space!space',
        name: '.',
        size: 4897,
        root: {},
        parentReference: { id: 'storage$space', path: '.' },
        '@libre.graph.permissions.actions.allowedValues': managerActions
      } as any,
      space,
      { path: '/' }
    )

    expect(r.isFolder).toBe(true)
    expect(r.type).toBe('folder')
    expect(r.path).toBe('/')
  })

  it('carries the facets and the lock through', () => {
    const r = buildResourceFromDriveItem(
      {
        id: 'storage$space!song',
        name: 'fight.mp3',
        size: 42,
        file: { mimeType: 'audio/mpeg' },
        audio: { artist: 'Motörhead', title: 'Fight' },
        lockInfo: { lockType: 'exclusive', owners: [{ displayName: 'Alice' }] },
        pendingOperations: { pendingContentUpdate: {} },
        '@libre.graph.shareTypes': ['user', 'link'],
        '@libre.graph.permissions.actions.allowedValues': managerActions
      } as any,
      space,
      { parentPath: '/music' }
    )

    expect(r.isFolder).toBe(false)
    expect(r.extension).toBe('mp3')
    expect(r.path).toBe('/music/fight.mp3')
    expect(r.mimeType).toBe('audio/mpeg')
    expect((r as any).audio.artist).toBe('Motörhead')
    expect(r.locked).toBe(true)
    expect(r.lockOwner).toBe('Alice')
    expect(r.processing).toBe(true)
    // graph reports keys, consumers compare against the numeric share types
    expect(r.shareTypes).toEqual([ShareTypes.user.value, ShareTypes.link.value])
  })

  it('has a preview exactly when the server expanded thumbnails for it', () => {
    const withThumbnail = buildResourceFromDriveItem(
      {
        id: 'x',
        name: 'bild.jpg',
        file: { mimeType: 'image/jpeg' },
        thumbnails: [{ small: { url: 'https://cloud.test/preview' } }]
      } as any,
      space
    )
    const withoutThumbnail = buildResourceFromDriveItem(
      { id: 'y', name: 'notes.json', file: { mimeType: 'application/json' } } as any,
      space
    )

    expect(withThumbnail.hasPreview()).toBe(true)
    expect(withoutThumbnail.hasPreview()).toBe(false)
  })

  it('marks an item in a received share as shared, and its root as mounted', () => {
    const remoteItem = { id: 'other$drive!item', path: '/Project X' }
    const root = buildResourceFromDriveItem(
      { id: 'x', name: 'Project X', remoteItem } as any,
      space,
      {
        isShareRoot: true
      }
    )
    const child = buildResourceFromDriveItem({ id: 'y', name: 'a.txt', remoteItem } as any, space)

    expect(root.isShareRoot()).toBe(true)
    expect(root.isMounted()).toBe(true)
    expect(root.isReceivedShare()).toBe(true)
    expect(root.remoteItemPath).toBe('/Project X')
    expect(child.isShareRoot()).toBe(false)
    expect(child.isMounted()).toBe(false)
    expect(child.isReceivedShare()).toBe(true)
  })

  it('carries the photo facets and a complex extension through', () => {
    const r = buildResourceFromDriveItem(
      {
        id: 'storage$space!node',
        name: 'backup.tar.gz',
        file: { mimeType: 'application/gzip' },
        '@libre.graph.livePhoto': { contentId: 'abc' }
      } as any,
      space
    )

    expect(r.extension).toBe('tar.gz')
    expect(r.livePhoto).toEqual({ contentId: 'abc' })
    expect(r.nodeId).toBe('node')
  })
})

describe('buildSearchResource', () => {
  it('places a hit in its drive by the parent reference', () => {
    const r = buildSearchResource({
      summary: 'some <mark>match</mark>',
      resource: {
        id: 'storage$space!file',
        name: 'notes.md',
        file: { mimeType: 'text/markdown' },
        parentReference: { driveId: 'storage$space', id: 'storage$space!dir', path: '/docs' }
      }
    })

    expect(r.path).toBe('/docs/notes.md')
    expect(r.webDavPath).toBe('/spaces/storage$space/docs/notes.md')
    expect(r.parentFolderId).toBe('storage$space!dir')
    expect(r.highlights).toBe('some <mark>match</mark>')
    expect(r.isShareRoot()).toBe(false)
  })

  it('places a hit at the root of its drive', () => {
    const r = buildSearchResource({
      resource: {
        id: 'storage$space!file',
        name: 'notes.md',
        parentReference: { driveId: 'storage$space', id: 'storage$space!space', path: '/' }
      }
    })

    expect(r.path).toBe('/notes.md')
    expect(r.webDavPath).toBe('/spaces/storage$space/notes.md')
    expect(r.highlights).toBe('')
  })

  it('places a hit inside a received share relative to the share', () => {
    const r = buildSearchResource({
      resource: {
        id: 'storage$owner!file',
        name: 'a.txt',
        remoteItem: { id: 'storage$owner!shared', path: '/Project X' },
        parentReference: {
          driveId: 'shares$jail!mountpoint',
          id: 'storage$owner!shared',
          path: '/'
        }
      }
    })

    expect(r.path).toBe('/a.txt')
    expect(r.webDavPath).toBe('/spaces/shares$jail!mountpoint/a.txt')
    expect(r.isShareRoot()).toBe(false)
    expect(r.isReceivedShare()).toBe(true)
  })

  it('reports the root of a received share as the share root', () => {
    const r = buildSearchResource({
      resource: {
        id: 'storage$owner!shared',
        name: 'Project X',
        folder: {},
        remoteItem: { id: 'storage$owner!shared', path: '/Project X' },
        parentReference: { driveId: 'shares$jail!mountpoint' }
      }
    })

    expect(r.path).toBe('/')
    expect(r.webDavPath).toBe('/spaces/shares$jail!mountpoint')
    expect(r.isShareRoot()).toBe(true)
    expect(r.isMounted()).toBe(true)
  })
})
