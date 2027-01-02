import type { MaybeRef } from 'vue'
import { RouteLocationRaw } from 'vue-router'
import type { Icon } from './icons'
import type { Props as OcTreeItemProps } from '../components/OcTree/OcTreeItem.vue'

export interface ContextualHelperDataListItem {
  text: string
  headline?: boolean
}

export interface ContextualHelperData {
  title: string
  text?: string
  list?: ContextualHelperDataListItem[]
  readMoreLink?: string
}

export interface ContextualHelper {
  isEnabled: boolean
  data: ContextualHelperData
}

export interface PasswordPolicyRule {
  code: string
  message: string
  helperMessage?: string
  format: (number | string)[]
  verified: boolean
}

export interface PasswordPolicy {
  rules: Record<string, unknown>

  check(password: string): boolean

  missing(password: string): {
    rules: PasswordPolicyRule[]
  }
}

// FIXME: ideally the id should not be optional, but some generated types (e.g. User and Group) need this
export type Item = {
  id?: string
}

export type FieldType = {
  name: string
  title?: string
  headerType?: string
  type?: string
  callback?: (item: any) => void
  alignH?: 'left' | 'center' | 'right'
  alignV?: 'top' | 'middle' | 'bottom'
  width?: 'auto' | 'shrink' | 'expand'
  wrap?: 'break' | 'nowrap' | 'truncate'
  thClass?: string
  tdClass?: string
  sortable?: boolean
  sortDir?: string
  prop?: string
  accessibleLabelCallback?: (item: Item) => string
}

export type Recipient = {
  name: string
  icon?: {
    name: string
    label: string
  }
}

export interface BreadcrumbItem {
  id?: string
  text: string
  to?: RouteLocationRaw
  allowContextActions?: boolean
  onClick?: () => void
  isTruncationPlaceholder?: boolean
  isStaticNav?: boolean
  icon?: Icon
  iconAccessibleLabel?: string
}

export type AppearanceType = 'filled' | 'outline' | 'raw' | 'raw-inverse'
export type ColorRoleType =
  | 'primary'
  | 'primaryContainer'
  | 'primaryFixed'
  | 'secondary'
  | 'secondaryContainer'
  | 'secondaryFixed'
  | 'tertiary'
  | 'tertiaryContainer'
  | 'tertiaryFixed'
  | 'surface'
  | 'surfaceContainer'
  | 'chrome'
export type FillType = 'fill' | 'line' | 'none'
export type SizeType = 'xsmall' | 'small' | 'medium' | 'large' | 'xlarge' | 'xxlarge' | 'xxxlarge'
export type JustifyContentType =
  'left' | 'center' | 'right' | 'space-around' | 'space-between' | 'space-evenly'

export enum SortDir {
  Desc = 'desc',
  Asc = 'asc'
}

export type PageSizeOption = string | number | boolean

/** the value of a select: an option, or a list of options with `multiple` */
export type SelectValue<T, M extends boolean> = M extends true ? T[] : T

export type TreeNodeId = string | number

/**
 * Why the tree asks for the nodes below a node: the user expanded it (`expand`), it got shown
 * expanded without that, e.g. from the start or with a node above it (`show`), or the tree got
 * asked to load them again (`reload`).
 */
export type TreeLoadReason = 'expand' | 'show' | 'reload'
/**
 * What a user asks for who selects an item of a tree: only that item (`only`), that item more or
 * less (`toggle`, with Ctrl or Meta) or all items up to it (`range`, with Shift).
 */
export type TreeSelectMode = 'only' | 'toggle' | 'range'
/** the names of the properties of a node that hold a value of the given type */
export type TreeNodeKey<T, V> = {
  [K in keyof T & string]-?: T[K] extends V | undefined ? K : never
}[keyof T & string]
/** the properties and attributes of an `oc-tree-item` */
export type TreeItemProps = Partial<OcTreeItemProps> & Record<string, unknown>
/**
 * returns the properties and attributes for the `oc-tree-item` of a node. it is called once per
 * node, and again when reactive state changes that it reads. the values can be refs, e.g. computed
 * ones, so a change only concerns the nodes whose value it changes. it can inject, the refs it
 * returns can't, like in the setup of a component.
 */
export type TreeItemPropsGetter<T> = (
  node: T
) =>
  | ({ [K in keyof OcTreeItemProps]?: MaybeRef<OcTreeItemProps[K]> } & Record<string, unknown>)
  | undefined
