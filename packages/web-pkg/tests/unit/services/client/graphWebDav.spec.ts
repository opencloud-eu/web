import { SpaceResource } from '@opencloud-eu/web-client'
import { DavProperty, WebDAV } from '@opencloud-eu/web-client/webdav'
import { Graph } from '@opencloud-eu/web-client/graph'
import { DriveItem } from '@opencloud-eu/web-client/graph/generated'
import { createGraphWebDav } from '../../../../src/services/client/graphWebDav'

const space = {
  id: 'storage$space',
  webDavPath: '/dav/spaces/storage$space',
  driveType: 'personal'
} as unknown as SpaceResource

const file = {
  id: 'storage$space!item',
  name: 'lorem.txt',
  file: { mimeType: 'text/plain' },
  parentReference: { path: '/Documents' }
} as DriveItem

function getDav(driveItem: DriveItem = file) {
  const statDriveItem = vi.fn().mockResolvedValue(driveItem)
  const inner = {
    getFileInfo: vi.fn(),
    listFiles: vi.fn().mockResolvedValue({ resource: {}, children: [] })
  } as unknown as WebDAV
  const dav = createGraphWebDav(
    inner,
    () => ({ driveItems: { statDriveItem } }) as unknown as Graph
  )
  return { dav, statDriveItem, inner }
}

describe('createGraphWebDav', () => {
  it('stats by id', async () => {
    const { dav, statDriveItem, inner } = getDav()

    const resource = await dav.getFileInfo(space, { fileId: 'storage$space!item' })

    expect(statDriveItem.mock.calls[0][0]).toBe('storage$space')
    expect(statDriveItem.mock.calls[0][1]).toEqual({ itemId: 'storage$space!item' })
    expect(inner.getFileInfo).not.toHaveBeenCalled()
    expect(resource.name).toBe('lorem.txt')
    expect(resource.mimeType).toBe('text/plain')
  })

  it('stats by path and keeps the requested one', async () => {
    const { dav, statDriveItem } = getDav()

    const resource = await dav.getFileInfo(space, { path: '/Documents/lorem.txt' })

    expect(statDriveItem.mock.calls[0][1]).toEqual({ path: '/Documents/lorem.txt' })
    expect(resource.path).toBe('/Documents/lorem.txt')
  })

  it('derives the path from the item when only an id was given', async () => {
    const { dav } = getDav()

    const resource = await dav.getFileInfo(space, { fileId: 'storage$space!item' })

    expect(resource.path).toBe('/Documents/lorem.txt')
  })

  it('leaves a public link to webdav', async () => {
    const { dav, statDriveItem, inner } = getDav()
    const publicSpace = {
      ...space,
      id: 'sometoken',
      driveType: 'public'
    } as unknown as SpaceResource

    await dav.getFileInfo(publicSpace, { path: '/' })
    await dav.listFiles(publicSpace, { path: '/' })

    expect(statDriveItem).not.toHaveBeenCalled()
    expect(inner.listFiles).toHaveBeenCalledTimes(2)
  })

  it('carries the status and the error code of a graph error over', async () => {
    const statDriveItem = vi.fn().mockRejectedValue({
      response: {
        status: 404,
        data: { error: { code: 'itemNotFound', message: 'not found' } }
      }
    })
    const dav = createGraphWebDav(
      { getFileInfo: vi.fn() } as unknown as WebDAV,
      () => ({ driveItems: { statDriveItem } }) as unknown as Graph
    )

    await expect(dav.getFileInfo(space, { path: '/' })).rejects.toMatchObject({
      statusCode: 404,
      errorCode: 'itemNotFound'
    })
  })

  it.each([
    ['an item', file, '/Documents/lorem.txt'],
    [
      'the drive root',
      { id: 'storage$space!space', name: 'Admin', root: {}, parentReference: { path: '/' } },
      '/'
    ]
  ])('looks up the path of %s by its id', async (_, driveItem, path) => {
    const { dav } = getDav(driveItem as DriveItem)

    expect(await dav.getPathForFileId(driveItem.id)).toBe(path)
  })

  it('asks for the previews', async () => {
    const { dav, statDriveItem } = getDav()

    await dav.getFileInfo(space, { fileId: 'storage$space!item' })

    expect(statDriveItem.mock.calls[0][2].expand).toEqual(new Set(['thumbnails']))
  })

  it('leaves a request for the download url to webdav', async () => {
    const { dav, statDriveItem, inner } = getDav()

    await dav.getFileInfo(
      space,
      { fileId: 'storage$space!item' },
      { davProperties: [DavProperty.DownloadURL] }
    )

    expect(statDriveItem).not.toHaveBeenCalled()
    expect(inner.listFiles).toHaveBeenCalledTimes(1)
  })
})
