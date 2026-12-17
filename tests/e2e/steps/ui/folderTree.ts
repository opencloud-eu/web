import { When, Then } from '../../environment/fixtures'
import { DataTable } from 'playwright-bdd'
import { expect } from '@playwright/test'
import { World } from '../../environment/world'
import { objects } from '../../support'
import { actorPage, pageObjectFor } from '../../environment/pageObject'
import { DragSource } from '../../support/objects/app-files/folderTree/actions'
import {
  createResources,
  deleteResource,
  moveOrCopyResource,
  renameResource
} from '../../support/objects/app-files/resource/actions'

When(
  /^"([^"]*)" drags the following resources? from the (files list|folder tree) using drag-drop$/,
  async (
    { world }: { world: World },
    stepUser: string,
    from: DragSource,
    stepTable: DataTable
  ): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    for (const { resource, to } of stepTable.hashes()) {
      await folderTreeObject.drag({ resource, from, to })
    }
  }
)

When(
  '{string} drags the following resources at once from the files list to {string} using drag-drop',
  async (
    { world }: { world: World },
    stepUser: string,
    to: string,
    stepTable: DataTable
  ): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    const resources = stepTable.hashes().map(({ resource }) => resource)
    await folderTreeObject.dragSelected({ resources, to })
  }
)

When(
  '{string} drags the resource {string} from the files list to the collapsed folder {string} of the folder tree',
  async (
    { world }: { world: World },
    stepUser: string,
    resource: string,
    to: string
  ): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    await folderTreeObject.dragExpandingTree({ resource, to })
  }
)

When(
  '{string} drops the following resource(s) onto the folder tree',
  async ({ world }: { world: World }, stepUser: string, stepTable: DataTable): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    for (const { resource, to } of stepTable.hashes()) {
      await folderTreeObject.upload({
        resources: [world.filesEnvironment.getFile({ name: resource })],
        to
      })
    }
  }
)

When(
  '{string} undoes the move using the notification',
  async ({ world }: { world: World }, stepUser: string): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    await folderTreeObject.undoMove()
  }
)

When(
  '{string} opens the folder {string} using the folder tree',
  async ({ world }: { world: World }, stepUser: string, treePath: string): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    await folderTreeObject.open(treePath)
  }
)

When(
  '{string} collapses the folder {string} in the folder tree',
  async ({ world }: { world: World }, stepUser: string, treePath: string): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    await folderTreeObject.collapse(treePath)
  }
)

// unlike the steps of the resource object, it doesn't reload the page afterwards, so it shows how
// the trees follow changes made in the files list
When(
  '{string} changes the following resources in the files list',
  async ({ world }: { world: World }, stepUser: string, stepTable: DataTable): Promise<void> => {
    const page = actorPage(world, stepUser)
    for (const { action, resource, to } of stepTable.hashes()) {
      switch (action) {
        case 'create folder':
          await createResources({ page, name: resource, type: 'folder' })
          break
        case 'rename':
          await renameResource({ page, resource, newName: to })
          break
        case 'move':
          // via the context menu of the resource, a selection left by other actions stays out
          await moveOrCopyResource({
            page,
            resource,
            newLocation: to,
            action: 'move',
            method: 'dropdown-menu'
          })
          break
        case 'delete':
          await deleteResource({
            page,
            resourcesWithInfo: [{ name: resource }],
            via: 'CONTEXT_MENU'
          })
          break
        default:
          throw new Error(`unknown action "${action}"`)
      }
    }
  }
)

Then(
  /^"([^"]*)" should not be able to drag the following resources? from the (files list|folder tree) using drag-drop$/,
  async (
    { world }: { world: World },
    stepUser: string,
    from: DragSource,
    stepTable: DataTable
  ): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    for (const { resource, to, message } of stepTable.hashes()) {
      await folderTreeObject.tryToDrag({ resource, from, to, message })
    }
  }
)

Then(
  /^"([^"]*)" (should|should not) see the following folders? in the folder tree$/,
  async (
    { world }: { world: World },
    stepUser: string,
    actionType: string,
    stepTable: DataTable
  ): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    for (const { folder } of stepTable.hashes()) {
      const row = await folderTreeObject.getTreeItemRow(folder)
      if (actionType === 'should') {
        await expect(row).toBeVisible()
      } else {
        await expect(row).not.toBeVisible()
      }
    }
  }
)

Then(
  '{string} should see the following folders below {string} in the folder tree',
  async (
    { world }: { world: World },
    stepUser: string,
    treePath: string,
    stepTable: DataTable
  ): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    const expected = stepTable.hashes().map(({ folder }) => folder)
    await expect.poll(() => folderTreeObject.getChildFolderNames(treePath)).toEqual(expected)
  }
)

Then(
  '{string} should see the folder {string} as the current location in the folder tree',
  async ({ world }: { world: World }, stepUser: string, treePath: string): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    const item = await folderTreeObject.getTreeItem(treePath)
    await expect(item).toHaveAttribute('aria-current', 'location')
  }
)

Then(
  '{string} should see the following folders of the folder tree truncated within the sidebar',
  async ({ world }: { world: World }, stepUser: string, stepTable: DataTable): Promise<void> => {
    const folderTreeObject = pageObjectFor(world, stepUser, objects.applicationFiles.FolderTree)
    for (const { folder } of stepTable.hashes()) {
      const layout = await folderTreeObject.getTreeItemLayout(folder)
      expect(layout, folder).toEqual({
        // the full name stays available as tooltip
        name: folder.split('/').pop(),
        isTruncated: true,
        overflowsSidebar: false,
        isIconHidden: false
      })
    }
  }
)
