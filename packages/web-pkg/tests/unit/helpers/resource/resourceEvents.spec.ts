import { mock } from 'vitest-mock-extended'
import {
  eventBus,
  publishResourcesChanged,
  publishTransferFinished,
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
})
