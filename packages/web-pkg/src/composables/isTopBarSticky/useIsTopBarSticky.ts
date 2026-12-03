import { computed, unref } from 'vue'
import { useWindowSize } from '@vueuse/core'

/**
 * Determines if the topbar (including table headers) should be sticky or not.
 * With a vertical height less than 500px, the topbar should not be sticky because
 * it takes up too much space and overflows content.
 */
export const useIsTopBarSticky = () => {
  const { height } = useWindowSize()
  const isSticky = computed(() => unref(height) > 500)

  return { isSticky }
}
