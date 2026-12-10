import { inject, InjectionKey, provide, ref } from 'vue'
import { useEventListener } from '@vueuse/core'

type Announce = (message: string) => void

const treeAnnouncerKey: InjectionKey<Announce> = Symbol('ocTreeAnnouncer')

/** the tree has one announcer for the drop hints of all its items */
export function provideTreeAnnouncer() {
  const announcement = ref('')

  // an item clearing its hint must not clear the one of the item the drag moved to
  provide(treeAnnouncerKey, (message) => {
    if (message) {
      announcement.value = message
    }
  })
  useEventListener(document, 'dragend', () => {
    announcement.value = ''
  })

  return { announcement }
}

export function useTreeAnnouncer() {
  return inject(treeAnnouncerKey, undefined)
}
