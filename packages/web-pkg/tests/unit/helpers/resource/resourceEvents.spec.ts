import { mock } from 'vitest-mock-extended'
import type { Resource, SpaceResource } from '@opencloud-eu/web-client'
import {
  eventBus,
  publishResourcesChanged,
  publishTransferFinished,
  resourceDeletedEventTopic,
  ResourcesChangedEvent,
  resourcesChangedEventTopic,
  TransferFinishedEvent,
  transferFinishedEventTopic
} from '../../../../src'

describe('resourceEvents', () => {
  it.each([
    {
      topic: resourcesChangedEventTopic,
      publish: () => publishResourcesChanged(mock<ResourcesChangedEvent>())
    },
    {
      topic: transferFinishedEventTopic,
      publish: () => publishTransferFinished(mock<TransferFinishedEvent>())
    }
  ])('reports to the subscribers of $topic', ({ topic, publish }) => {
    const listener = vi.fn()
    const token = eventBus.subscribe(topic, listener)

    publish()

    expect(listener).toHaveBeenCalledOnce()
    eventBus.unsubscribe(topic, token)
  })
  it.each([
    {
      topic: resourcesChangedEventTopic,
      publish: () => publishResourcesChanged(mock<ResourcesChangedEvent>())
    },
    {
      topic: transferFinishedEventTopic,
      publish: () => publishTransferFinished(mock<TransferFinishedEvent>())
    }
  ])('does not let a failing subscriber of $topic reach what reported', ({ topic, publish }) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const token = eventBus.subscribe(topic, () => {
      throw new Error('failing subscriber')
    })

    expect(publish).not.toThrow()
    expect(consoleError).toHaveBeenCalled()
    eventBus.unsubscribe(topic, token)
  })

  describe('deprecated topic of deletes', () => {
    it('gets the deleted resources of a delete', () => {
      const listener = vi.fn()
      const token = eventBus.subscribe(resourceDeletedEventTopic, listener)
      const resources = [mock<Resource>()]

      publishResourcesChanged({ kind: 'deleted', space: mock<SpaceResource>(), resources })

      expect(listener).toHaveBeenCalledWith(resources)
      eventBus.unsubscribe(resourceDeletedEventTopic, token)
    })
    it('gets nothing of other changes', () => {
      const listener = vi.fn()
      const token = eventBus.subscribe(resourceDeletedEventTopic, listener)

      publishResourcesChanged({
        kind: 'restored',
        space: mock<SpaceResource>(),
        resources: [mock<Resource>()],
        createdFolderPaths: []
      })

      expect(listener).not.toHaveBeenCalled()
      eventBus.unsubscribe(resourceDeletedEventTopic, token)
    })
    it('does not let a failing subscriber reach what reported', () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const token = eventBus.subscribe(resourceDeletedEventTopic, () => {
        throw new Error('failing subscriber')
      })

      expect(() =>
        publishResourcesChanged({ kind: 'deleted', space: mock<SpaceResource>(), resources: [] })
      ).not.toThrow()
      eventBus.unsubscribe(resourceDeletedEventTopic, token)
    })
  })
})
