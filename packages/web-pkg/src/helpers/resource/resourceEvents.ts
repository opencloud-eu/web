import type { Resource, SpaceResource } from '@opencloud-eu/web-client'
import type { TransferData } from './conflictHandling/types'
import { eventBus } from '../../services/eventBus'

// what got reported is done, a failing subscriber must not make it look failed
function publishSafely(topic: string, event: unknown) {
  try {
    eventBus.publish(topic, event)
  } catch (error) {
    console.error(error)
  }
}

/**
 * Published on the event bus when a transfer (move or copy) finished, wherever it got started
 * (clipboard, location picker, drag and drop), so others can update to it. Only published when at
 * least one resource got transferred.
 */
export const transferFinishedEventTopic = 'runtime.resources.transfer.finished'

export interface TransferFinishedEvent {
  /** every requested transfer, also failed ones, getSucceededTransfers picks the others */
  transferData: TransferData[]
  /**
   * the transferred resources as plain data of the worker (no methods), moved ones keep their id,
   * copies have none
   */
  successful: Resource[]
}

export function publishTransferFinished(event: TransferFinishedEvent) {
  publishSafely(transferFinishedEventTopic, event)
}

/**
 * Published on the event bus when the user's own actions changed resources: renamed, deleted
 * (moved to the trash) or restored from the trash, once the action and the update of its view are
 * done. Changes of others, e.g. via server sent events, and renames of received shares, which
 * rename their share space, don't get published.
 */
export const resourcesChangedEventTopic = 'runtime.resources.changed'

/**
 * Published with the deleted resources along with a `deleted` change.
 * @deprecated use {@link resourcesChangedEventTopic}
 */
export const resourceDeletedEventTopic = 'runtime.resource.deleted'

export type ResourcesChangedEvent =
  | {
      kind: 'renamed'
      space: SpaceResource
      /** the resource with its new name and path */
      resource: Resource
      oldPath: string
    }
  | {
      kind: 'deleted'
      space: SpaceResource
      /** the resources as listed, with cleartext paths inside an unlocked vault */
      resources: Resource[]
    }
  | {
      kind: 'restored'
      space: SpaceResource
      /**
       * the restored resources at their original paths, in server form inside an unlocked vault, as
       * plain data of the worker (no methods)
       */
      resources: Resource[]
      /** missing parent folders that got created for the restored resources, same paths */
      createdFolderPaths: string[]
    }

export function publishResourcesChanged(event: ResourcesChangedEvent) {
  publishSafely(resourcesChangedEventTopic, event)
  if (event.kind === 'deleted') {
    // for extensions that still listen to it
    publishSafely(resourceDeletedEventTopic, event.resources)
  }
}
