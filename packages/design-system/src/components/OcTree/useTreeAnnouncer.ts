import { inject, InjectionKey, provide } from 'vue'

type AnnounceHint = (message: string, item: symbol) => void

const treeAnnouncerKey: InjectionKey<AnnounceHint> = Symbol('ocTreeAnnouncer')

/** the tree has one announcer for the drop hints of all its items */
export function provideTreeAnnouncer(announce: (message: string) => void) {
  let announcingItem: symbol | undefined

  provide(treeAnnouncerKey, (message, item) => {
    if (message) {
      announcingItem = item
      announce(message)
      return
    }
    // an item clearing its hint must not clear the one of the item the drag moved to
    if (announcingItem === item) {
      announcingItem = undefined
      announce('')
    }
  })
}

export function useTreeAnnouncer() {
  return inject(treeAnnouncerKey, undefined)
}
