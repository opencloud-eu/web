import { RouteLocationRaw } from 'vue-router'
import type { Icon } from './icons'
import type { Props as TreeItemProps } from '../components/OcTree/OcTreeItem.vue'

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
/** the names of the properties of a node that hold a value of the given type */
export type TreeNodeKey<T, V> = {
  [K in keyof T & string]-?: T[K] extends V | undefined ? K : never
}[keyof T & string]
/** returns the properties and attributes for the `oc-tree-item` of a node */
export type TreeItemPropsGetter<T> = (
  node: T
) => (Partial<TreeItemProps> & Record<string, unknown>) | undefined
