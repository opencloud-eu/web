import { AsyncComponentLoader, Component, defineAsyncComponent } from 'vue'
import AppLoadingError from './AppLoadingError.vue'
import AppLoadingSpinner from './AppLoadingSpinner.vue'

/**
 * A component that is only loaded once it is rendered, so it stays out of the
 * chunk that imports it, e.g. an app's entry. Shows a spinner if loading takes
 * longer than `delay` milliseconds, so fast loads don't flicker, and an error
 * if it fails.
 *
 * Not for modal content: the modal can't reach a component that isn't loaded
 * yet. Import those in the action's handler instead.
 *
 * Define it once per module, not in `setup`, so it loads only once.
 */
export function defineLazyComponent<T extends Component>(
  loader: AsyncComponentLoader<T>,
  { delay = 200 }: { delay?: number } = {}
): T {
  return defineAsyncComponent({
    loader,
    loadingComponent: AppLoadingSpinner,
    errorComponent: AppLoadingError,
    delay
  })
}
