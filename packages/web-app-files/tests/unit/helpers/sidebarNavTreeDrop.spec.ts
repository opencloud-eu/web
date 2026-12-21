import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  getNavTreeDropRefusal,
  getNavTreeDropRefusalMessage,
  NavTreeDropRefusal
} from '../../../src/helpers/sidebarNavTreeDrop'

const space = { id: 'space-1' } as SpaceResource
const otherSpace = { id: 'space-2' } as SpaceResource

function resource(path: string, storageId = 'space-1') {
  return { path, storageId } as Resource
}

function getRefusal(options: Partial<Parameters<typeof getNavTreeDropRefusal>[0]> = {}) {
  return getNavTreeDropRefusal({
    resources: [resource('/source/a'), resource('/source/b')],
    areMovable: true,
    targetSpace: space,
    targetFolder: resource('/target'),
    canUploadIntoTarget: true,
    ...options
  })
}

describe('getNavTreeDropRefusal', () => {
  it('allows moving resources into another folder of the same space', () => {
    expect(getRefusal()).toBeNull()
  })
  it('allows moving resources from a subfolder into a parent folder', () => {
    expect(getRefusal({ resources: [resource('/target/sub/a')] })).toBeNull()
  })
  it('allows moving a folder into a sibling that starts with its name', () => {
    expect(
      getRefusal({ resources: [resource('/docs')], targetFolder: resource('/docs-old') })
    ).toBeNull()
  })
  it('refuses resources the move action does not allow to move', () => {
    expect(getRefusal({ areMovable: false })).toBe('notMovable')
  })
  it('allows resources of different folders, e.g. out of search results', () => {
    expect(
      getRefusal({ resources: [resource('/source/a'), resource('/other/deeper/b')] })
    ).toBeNull()
  })
  it('allows resources that are only partly in the target already', () => {
    expect(getRefusal({ resources: [resource('/target/a'), resource('/source/b')] })).toBeNull()
  })
  it('refuses resources if one of them is of another space', () => {
    expect(
      getRefusal({ resources: [resource('/source/a'), resource('/source/b', 'space-2')] })
    ).toBe('otherSpace')
  })
  it('refuses resources of a received share as of another space', () => {
    expect(getRefusal({ resources: [resource('/shared/a', 'share-storage-id')] })).toBe(
      'otherSpace'
    )
  })
  it('refuses moving into another space', () => {
    expect(getRefusal({ targetSpace: otherSpace })).toBe('otherSpace')
  })
  describe('with spaces of the same storage provider', () => {
    const personal = { id: 'storage$personal' } as SpaceResource
    const project = { id: 'storage$project' } as SpaceResource

    it('allows moving resources into another space', () => {
      expect(
        getRefusal({
          resources: [resource('/source/a', personal.id), resource('/b', 'storage$other')],
          targetSpace: project,
          targetFolder: resource('/target', project.id)
        })
      ).toBeNull()
    })
    it('refuses resources of another storage provider', () => {
      expect(
        getRefusal({
          resources: [resource('/a', personal.id), resource('/b', 'ocm$share')],
          targetSpace: project
        })
      ).toBe('otherSpace')
    })
    it('takes the space of all resources from the source space, e.g. a share', () => {
      const share = { id: 'storage$personal!shared' } as SpaceResource
      expect(
        getRefusal({
          resources: [resource('/target/a', project.id)],
          sourceSpace: share,
          targetSpace: project,
          targetFolder: resource('/target', project.id)
        })
      ).toBeNull()
      expect(
        getRefusal({
          resources: [resource('/a', 'storage$owner')],
          sourceSpace: { id: 'ocm$share' } as SpaceResource,
          targetSpace: project
        })
      ).toBe('otherSpace')
    })
    it('ignores the paths of resources of another space', () => {
      expect(
        getRefusal({
          resources: [resource('/target', personal.id)],
          targetSpace: project,
          targetFolder: resource('/target/sub', project.id)
        })
      ).toBeNull()
      expect(
        getRefusal({
          resources: [resource('/target/a', personal.id)],
          targetSpace: project,
          targetFolder: resource('/target', project.id)
        })
      ).toBeNull()
    })
  })
  it('refuses moving a folder into itself', () => {
    expect(
      getRefusal({ resources: [resource('/target')], targetFolder: resource('/target') })
    ).toBe('intoItself')
  })
  it('refuses moving a folder into one of its subfolders', () => {
    expect(
      getRefusal({
        resources: [resource('/source/a'), resource('/folder')],
        targetFolder: resource('/folder/sub/deeper')
      })
    ).toBe('intoItself')
  })
  it('refuses dropping into the folder the resources already are in', () => {
    expect(getRefusal({ targetFolder: resource('/source') })).toBe('sameFolder')
  })
  it('refuses dropping into the space root the resources already are in', () => {
    expect(getRefusal({ resources: [resource('/a')], targetFolder: resource('/') })).toBe(
      'sameFolder'
    )
  })
  it('refuses folders without upload permission', () => {
    expect(getRefusal({ canUploadIntoTarget: false })).toBe('noPermission')
    expect(getRefusal({ canUploadIntoTarget: null })).toBe('permissionsPending')
  })
})

describe('getNavTreeDropRefusalMessage', () => {
  it('explains every refusal', () => {
    const refusals: NavTreeDropRefusal[] = [
      'notMovable',
      'otherSpace',
      'intoItself',
      'sameFolder',
      'noPermission',
      'noUploadPermission'
    ]
    const messages = refusals.map((refusal) =>
      getNavTreeDropRefusalMessage(refusal, (msg: string) => msg)
    )
    expect(new Set(messages).size).toBe(refusals.length)
    expect(messages.every(Boolean)).toBe(true)
  })
})
