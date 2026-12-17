import { expect, Locator, Page, Request } from '@playwright/test'
import util from 'util'
import { buildXpathLiteral } from '../../../utils/locator'
import { dragDropFolder } from '../../../utils/dragDrop'
import { checkBox, resourceNameSelector } from '../resource/shared'

// the nav items with a folder tree, the first segment of a tree path
const navItemsWithTree: Record<string, { navName: string; treeLabel: string }> = {
  Personal: { navName: 'files-spaces-generic', treeLabel: 'Personal folders' },
  Spaces: { navName: 'files-spaces-projects', treeLabel: 'Spaces' }
}
// nav items that are drop targets themselves: the root of the personal space and the trash
const dropNavItems: Record<string, string> = {
  Personal: 'files-spaces-generic',
  'Deleted files': 'files-trash-overview'
}

const sidebar = '#web-nav-sidebar'
const navItem = '//li[contains(@class,"oc-sidebar-nav-item")][.//a[@data-nav-name="%s"]]'
const navItemRow = '.oc-sidebar-nav-item-row'
const navItemToggle = '.oc-sidebar-nav-item-toggle'
// each node of a tree has its row and, while expanded, the list of its children
const treeNode = `xpath=./li[contains(@class,"oc-tree-item")][./div[contains(@class,"oc-tree-item-row")]//span[@title=%s]]`
const treeNodeRow = 'xpath=./div[contains(@class,"oc-tree-item-row")]'
const treeNodeChildren = 'xpath=./ul[contains(@class,"oc-tree-item-children")]'
const treeNodeChildNames = 'xpath=./li/div[contains(@class,"oc-tree-item-row")]//span[@title]'
const treeItemToggle = '.oc-tree-item-toggle'
const treeItemName = 'span[title]'
const uploadInfoSuccess = '.upload-info-label.upload-info-success'
const uploadInfoCloseButton = '#close-upload-info-btn'

export type DragSource = 'files list' | 'folder tree'

const parseTreePath = (treePath: string) => {
  const [navItemName, ...folders] = treePath.split('/').filter(Boolean)
  const tree = navItemsWithTree[navItemName]
  if (!tree) {
    throw new Error(
      `"${navItemName}" has no folder tree, expected one of: ${Object.keys(navItemsWithTree)}`
    )
  }
  return { navItemName, tree, folders }
}

const getNavItem = (page: Page, navName: string): Locator => {
  return page.locator(util.format(navItem, navName))
}

const getTree = (page: Page, treeLabel: string): Locator => {
  return page.getByRole('tree', { name: treeLabel, exact: true })
}

const getNode = (level: Locator, name: string): Locator => {
  return level.locator(util.format(treeNode, buildXpathLiteral(name)))
}

const expandNavItem = async (page: Page, navName: string): Promise<void> => {
  const toggle = getNavItem(page, navName).locator(navItemToggle)
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click()
  }
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
}

const expandNode = async (node: Locator): Promise<void> => {
  const row = node.locator(treeNodeRow)
  const item = row.getByRole('treeitem')
  await expect(item).toBeVisible()
  if ((await item.getAttribute('aria-expanded')) !== 'true') {
    await row.locator(treeItemToggle).click()
  }
  // a folder without subfolders isn't expandable, it loses the attribute once that's known
  await expect(item).not.toHaveAttribute('aria-expanded', 'false')
}

/**
 * The list of the folders below a node of a tree, e.g. `Personal/PARENT`, or the tree itself for
 * `Personal` or `Spaces`. Expands the nav item and the folders on the way.
 */
const getExpandedLevel = async (page: Page, treePath: string): Promise<Locator> => {
  const { tree, folders } = parseTreePath(treePath)
  await expandNavItem(page, tree.navName)
  let level = getTree(page, tree.treeLabel)
  for (const folder of folders) {
    const node = getNode(level, folder)
    await expandNode(node)
    level = node.locator(treeNodeChildren)
  }
  return level
}

/**
 * The row of a node of a sidebar folder tree, e.g. `Personal/PARENT/sub` or `Spaces/mySpace/docs`.
 * Expands the nav item and the folders above the node, so it shows up if it exists.
 */
export const getTreeItemRow = async (page: Page, treePath: string): Promise<Locator> => {
  const segments = treePath.split('/').filter(Boolean)
  if (segments.length < 2) {
    throw new Error(`"${treePath}" names no folder of a tree`)
  }
  const name = segments.pop()
  const level = await getExpandedLevel(page, segments.join('/'))
  return getNode(level, name).locator(treeNodeRow)
}

/** the row of a node, without expanding anything on the way */
const findTreeItemRow = (page: Page, treePath: string): Locator => {
  const { tree, folders } = parseTreePath(treePath)
  let level = getTree(page, tree.treeLabel)
  const name = folders.pop()
  for (const folder of folders) {
    level = getNode(level, folder).locator(treeNodeChildren)
  }
  return getNode(level, name).locator(treeNodeRow)
}

const getVisibleTreeItemRow = async (page: Page, treePath: string): Promise<Locator> => {
  const row = await getTreeItemRow(page, treePath)
  await expect(row).toBeVisible()
  return row
}

/** the names of the folders below a node of a tree in the order they are shown */
export const getChildFolderNames = async (page: Page, treePath: string): Promise<string[]> => {
  const level = await getExpandedLevel(page, treePath)
  const names = level.locator(treeNodeChildNames)
  await expect(names.first()).toBeVisible()
  return names.evaluateAll((elements) => elements.map((element) => element.getAttribute('title')))
}

export const collapseTreeItem = async (page: Page, treePath: string): Promise<void> => {
  const row = await getVisibleTreeItemRow(page, treePath)
  const item = row.getByRole('treeitem')
  if ((await item.getAttribute('aria-expanded')) === 'true') {
    await row.locator(treeItemToggle).click()
  }
  await expect(item).toHaveAttribute('aria-expanded', 'false')
}

export const openTreeItem = async (page: Page, treePath: string): Promise<void> => {
  const row = await getVisibleTreeItemRow(page, treePath)
  await row.getByRole('treeitem').click()
  await expect(row.getByRole('treeitem')).toHaveAttribute('aria-current', 'location')
  await page.locator('#app-loading-spinner').waitFor({ state: 'detached' })
}

/**
 * the item of a node, e.g. to check whether it is the current location. Only the nav item gets
 * expanded, the folders above the node have to be expanded already.
 */
export const getTreeItem = async (page: Page, treePath: string): Promise<Locator> => {
  await expandNavItem(page, parseTreePath(treePath).tree.navName)
  return findTreeItemRow(page, treePath).getByRole('treeitem')
}

/** undoes the last move via the button of its notification */
export const undoMove = async (page: Page): Promise<void> => {
  await Promise.all([
    page.waitForResponse((resp) => resp.status() === 201 && resp.request().method() === 'MOVE'),
    page.getByTestId('action-handler').first().click()
  ])
}

export interface TreeItemLayout {
  name: string
  isTruncated: boolean
  /** whether the row reaches beyond the sidebar, e.g. because a long name widens it */
  overflowsSidebar: boolean
  /** whether the icon of the folder is cut off, e.g. by the indentation of a deep level */
  isIconHidden: boolean
}

export const getTreeItemLayout = async (page: Page, treePath: string): Promise<TreeItemLayout> => {
  const row = await getVisibleTreeItemRow(page, treePath)
  const sidebarBox = await page.locator(sidebar).boundingBox()
  return row.evaluate(
    (row, { sidebarBox, treeItemName }) => {
      const name = row.querySelector<HTMLElement>(treeItemName)
      const icon = row.querySelector('[role="treeitem"] .oc-resource-icon')
      const rowBox = row.getBoundingClientRect()
      const iconBox = icon?.getBoundingClientRect()
      const sidebarRight = sidebarBox.x + sidebarBox.width
      return {
        name: name.getAttribute('title'),
        isTruncated:
          name.scrollWidth > name.clientWidth && getComputedStyle(name).textOverflow === 'ellipsis',
        overflowsSidebar: rowBox.right > sidebarRight + 1,
        isIconHidden: !iconBox || iconBox.width === 0 || iconBox.right > sidebarRight
      }
    },
    { sidebarBox, treeItemName }
  )
}

/**
 * waits until no folder of the trees loads its first subfolders: they show up then and move the
 * rows below, a drag would grab or hit the wrong one
 */
const waitForTreesToSettle = async (page: Page): Promise<void> => {
  await expect(page.locator('[role="treeitem"][aria-busy="true"]')).toHaveCount(0)
}

const getDropTarget = (page: Page, target: string): Promise<Locator> | Locator => {
  if (dropNavItems[target]) {
    return getNavItem(page, dropNavItems[target]).locator(navItemRow)
  }
  return getVisibleTreeItemRow(page, target)
}

const getDragSource = (
  page: Page,
  resource: string,
  from: DragSource
): Promise<Locator> | Locator => {
  if (from === 'folder tree') {
    return getVisibleTreeItemRow(page, resource)
  }
  return page.locator(util.format(resourceNameSelector, resource))
}

const waitForTransfer = (page: Page, resource: string, method: 'MOVE' | 'DELETE') => {
  const resourceName = resource.split('/').pop()
  return page.waitForResponse(
    (resp) =>
      decodeURIComponent(resp.url()).endsWith(`/${resourceName}`) &&
      [201, 204].includes(resp.status()) &&
      resp.request().method() === method
  )
}

export interface dragResourceArgs {
  page: Page
  resource: string
  from: DragSource
  to: string
}

/**
 * moves a resource into a folder of a tree or the root of the personal space, or deletes it via
 * the "Deleted files" nav item
 */
export const dragResource = async ({
  page,
  resource,
  from,
  to
}: dragResourceArgs): Promise<void> => {
  const source = await getDragSource(page, resource, from)
  const target = await getDropTarget(page, to)
  const method = to === 'Deleted files' ? 'DELETE' : 'MOVE'
  await waitForTreesToSettle(page)

  await Promise.all([waitForTransfer(page, resource, method), source.dragTo(target)])
  await expect(source).toBeHidden()
  // a moved folder shows up in its target, which expands for it
  if (from === 'folder tree' && method === 'MOVE') {
    const name = resource.split('/').pop()
    await expect(findTreeItemRow(page, `${to}/${name}`)).toBeVisible()
  }
  await waitForTreesToSettle(page)
}

export interface dragSelectedResourcesArgs {
  page: Page
  resources: string[]
  to: string
}

/** selects resources of the files list and drags them all at once */
export const dragSelectedResources = async ({
  page,
  resources,
  to
}: dragSelectedResourcesArgs): Promise<void> => {
  for (const resource of resources) {
    await page.locator(util.format(checkBox, resource)).check()
  }
  const source = page.locator(util.format(resourceNameSelector, resources[0]))
  const target = await getDropTarget(page, to)
  const method = to === 'Deleted files' ? 'DELETE' : 'MOVE'
  await waitForTreesToSettle(page)

  await Promise.all([
    ...resources.map((resource) => waitForTransfer(page, resource, method)),
    source.dragTo(target)
  ])
  for (const resource of resources) {
    await expect(page.locator(util.format(resourceNameSelector, resource))).toBeHidden()
  }
}

/**
 * drags a resource of the files list onto a collapsed folder of a tree: the drag rests on the nav
 * item and on each folder on the way until they expand
 */
export const dragResourceExpandingTree = async ({
  page,
  resource,
  to
}: Omit<dragResourceArgs, 'from'>): Promise<void> => {
  const { navItemName, tree, folders } = parseTreePath(to)
  const source = page.locator(util.format(resourceNameSelector, resource))
  const navItem = getNavItem(page, tree.navName)
  const navItemToggleButton = navItem.locator(navItemToggle)
  await expect(navItemToggleButton).toHaveAttribute('aria-expanded', 'false')

  await source.hover()
  await page.mouse.down()
  await navItem.locator(navItemRow).hover({ position: { x: 5, y: 5 } })
  await navItem.locator(navItemRow).hover()
  await expect(navItemToggleButton).toHaveAttribute('aria-expanded', 'true')

  let path = navItemName
  const targetName = folders.pop()
  for (const folder of folders) {
    path = `${path}/${folder}`
    const row = findTreeItemRow(page, path)
    await expect(row.getByRole('treeitem')).toHaveAttribute('aria-expanded', 'false')
    await row.hover()
    await expect(row.getByRole('treeitem')).toHaveAttribute('aria-expanded', 'true')
  }
  const target = findTreeItemRow(page, `${path}/${targetName}`)
  await target.hover({ position: { x: 5, y: 5 } })
  await target.hover()
  await Promise.all([waitForTransfer(page, resource, 'MOVE'), page.mouse.up()])
  await expect(source).toBeHidden()
}

export interface uploadToTreeItemArgs {
  page: Page
  resources: { name: string; path: string }[]
  to: string
}

/** drops files or folders of the operating system onto a folder of a tree */
export const uploadToTreeItem = async ({
  page,
  resources,
  to
}: uploadToTreeItemArgs): Promise<void> => {
  const target = await getDropTarget(page, to)
  await dragDropFolder(page, resources, target)
  await expect(page.locator(uploadInfoSuccess)).toBeVisible()
  await page.locator(uploadInfoCloseButton).click()
}

export interface tryToDragResourceArgs extends dragResourceArgs {
  message: string
}

/**
 * drags a resource onto a target that refuses it: checks the hint that explains why, drops it
 * there anyway and makes sure nothing got moved
 */
export const tryToDragResource = async ({
  page,
  resource,
  from,
  to,
  message
}: tryToDragResourceArgs): Promise<void> => {
  const source = await getDragSource(page, resource, from)
  const target = await getDropTarget(page, to)
  await waitForTreesToSettle(page)

  const transfers: Request[] = []
  const onRequest = (request: Request) => {
    if (['MOVE', 'COPY', 'DELETE'].includes(request.method())) {
      transfers.push(request)
    }
  }
  page.on('request', onRequest)
  try {
    await source.hover()
    await page.mouse.down()
    // the first move starts the drag, the next ones drag over the target
    await target.hover({ position: { x: 5, y: 5 } })
    await target.hover()
    await expect(page.getByRole('tooltip').filter({ hasText: message })).toBeVisible()
    await page.mouse.up()
    await expect(source).toBeVisible()
  } finally {
    page.off('request', onRequest)
  }
  expect(transfers.map((request) => `${request.method()} ${request.url()}`)).toEqual([])
}
