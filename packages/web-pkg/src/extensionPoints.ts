import {
  CustomComponent,
  CustomComponentExtension,
  ExtensionPoint,
  ResourceIndicatorExtension
} from './composables'
import { computed } from 'vue'
import { $gettext } from './utils/dummyGettext'

export const fileSideBarSpaceDetailsTableExtensionPoint: ExtensionPoint<CustomComponentExtension> =
  {
    id: 'app.files.sidebar.space-details.table',
    extensionType: 'customComponent'
  }

export const resourceIndicatorExtensionPoint: ExtensionPoint<ResourceIndicatorExtension> = {
  id: 'global.files.resource-indicator',
  extensionType: 'resourceIndicator',
  multiple: true
}

export type ProgressBarProps = {
  /** 0 to 100, `null` while there is no progress to tell */
  progress: number | null
  active: boolean
  /** how often the progress is told, in milliseconds, when it is told at a steady pace */
  updateInterval?: number
}

export type ProgressBarComponent = CustomComponent<ProgressBarProps>

export type ProgressBarExtension = CustomComponentExtension<ProgressBarComponent>

/**
 * The progress bar the user picked. Its component gets `ProgressBarProps` as props. Apps show it
 * for a progress of their own with `CustomComponentTarget` and hand the props over as its
 * `componentProps`.
 *
 * A place that puts the bar on top of a top bar, like the one at the upper edge of the window does
 * with the header, sets the CSS variable `--oc-progress-bar-topbar-offset-y` to the height of that
 * top bar. A bar that is too tall to sit on the edge moves itself down by it and shows below the
 * top bar. A bar is free to ignore it. A place that keeps room of its own for the bar does not set
 * it.
 */
export const progressBarExtensionPoint: ExtensionPoint<ProgressBarExtension> = {
  id: 'app.runtime.global-progress-bar',
  extensionType: 'customComponent',
  multiple: false,
  defaultExtensionId: 'com.github.opencloud-eu.web.runtime.default-progress-bar',
  userPreference: {
    label: $gettext('Global progress bar'),
    description: $gettext('Customize your progress bar')
  }
}

export const extensionPoints = () => {
  return computed<ExtensionPoint<any>[]>(() => {
    return [fileSideBarSpaceDetailsTableExtensionPoint, resourceIndicatorExtensionPoint]
  })
}
