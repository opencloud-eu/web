import { CustomComponentExtension, ExtensionPoint, ResourceIndicatorExtension } from './composables'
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

/**
 * The progress bar the user picked. Its component gets `progress` (0 to 100, `null` while there is
 * no progress to tell) and `active` as props, and `updateInterval` (milliseconds) when the progress
 * is told at a steady pace. Apps show it for a progress of their own with `CustomComponentTarget`
 * and hand these over as its `componentProps`.
 */
export const progressBarExtensionPoint: ExtensionPoint<CustomComponentExtension> = {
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
