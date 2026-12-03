import type { Resource, SpaceResource } from '@opencloud-eu/web-client'
import type { TransferData } from './conflictHandling/types'
import { eventBus } from '../../services/eventBus'

/**
 * Published on the event bus when a transfer (move or copy) finished, wherever it got started
 * (clipboard, location picker, drag and drop), so others can update to it, e.g. the sidebar folder
 * trees of the files app.
 */
export const transferFinishedEventTopic = 'runtime.resources.transfer.finished'

export interface TransferFinishedEvent {
  transferData: TransferData[]
  /** the transferred resources, moved ones keep their id */
  successful: Resource[]
}

export function publishTransferFinished(event: TransferFinishedEvent) {
  eventBus.publish(transferFinishedEventTopic, event)
}

/**
 * Published on the event bus when the user's own actions changed resources: renamed, deleted
 * (moved to the trash) or restored from the trash, once the action and the update of its view are
 * done. Changes of others, e.g. via server sent events, don't get published.
 */
export const resourcesChangedEventTopic = 'runtime.resources.changed'

export type ResourcesChangedEvent =
  | {
      kind: 'renamed'
      space: SpaceResource
      /** the resource with its new name and path */
      resource: Resource
      oldPath: string
    }
  | { kind: 'deleted'; space: SpaceResource; resources: Resource[] }
  | {
      kind: 'restored'
      space: SpaceResource
      /** the restored resources at their original paths, encrypted ones inside an unlocked vault */
      resources: Resource[]
      /** missing parent folders that got created for the restored resources, same paths */
      createdFolderPaths: string[]
    }

export function publishResourcesChanged(event: ResourcesChangedEvent) {
  eventBus.publish(resourcesChangedEventTopic, event)
}
