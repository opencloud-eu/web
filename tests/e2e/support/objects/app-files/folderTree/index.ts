import { Locator, Page } from '@playwright/test'
import * as po from './actions'

/**
 * The folder trees below the Personal and Spaces items of the sidebar navigation. Folders are
 * named by their tree path, e.g. `Personal/PARENT/sub` or `Spaces/mySpace/docs`.
 */
export class FolderTree {
  #page: Page

  constructor({ page }: { page: Page }) {
    this.#page = page
  }

  /** the row of the folder, its folders above get expanded */
  getTreeItemRow(treePath: string): Promise<Locator> {
    return po.getTreeItemRow(this.#page, treePath)
  }

  getTreeItem(treePath: string): Promise<Locator> {
    return po.getTreeItem(this.#page, treePath)
  }

  getChildFolderNames(treePath: string): Promise<string[]> {
    return po.getChildFolderNames(this.#page, treePath)
  }

  getTreeItemLayout(treePath: string): Promise<po.TreeItemLayout> {
    return po.getTreeItemLayout(this.#page, treePath)
  }

  open(treePath: string): Promise<void> {
    return po.openTreeItem(this.#page, treePath)
  }

  collapse(treePath: string): Promise<void> {
    return po.collapseTreeItem(this.#page, treePath)
  }

  drag(args: Omit<po.dragResourceArgs, 'page'>): Promise<void> {
    return po.dragResource({ ...args, page: this.#page })
  }

  dragSelected(args: Omit<po.dragSelectedResourcesArgs, 'page'>): Promise<void> {
    return po.dragSelectedResources({ ...args, page: this.#page })
  }

  dragExpandingTree(args: Omit<po.dragResourceArgs, 'page' | 'from'>): Promise<void> {
    return po.dragResourceExpandingTree({ ...args, page: this.#page })
  }

  tryToDrag(args: Omit<po.tryToDragResourceArgs, 'page'>): Promise<void> {
    return po.tryToDragResource({ ...args, page: this.#page })
  }

  upload(args: Omit<po.uploadToTreeItemArgs, 'page'>): Promise<void> {
    return po.uploadToTreeItem({ ...args, page: this.#page })
  }

  undoMove(): Promise<void> {
    return po.undoMove(this.#page)
  }
}
