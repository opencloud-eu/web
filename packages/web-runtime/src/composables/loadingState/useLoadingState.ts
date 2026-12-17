import { onBeforeUnmount, ref } from 'vue'
import { eventBus, LoadingEventTopics, useLoadingService } from '@opencloud-eu/web-pkg'

export function useLoadingState() {
  const loadingService = useLoadingService()
  const isLoading = ref(loadingService.isLoading)
  const currentProgress = ref(loadingService.currentProgress)

  function update() {
    isLoading.value = loadingService.isLoading
    currentProgress.value = loadingService.currentProgress
  }

  const subscriptions = Object.values(LoadingEventTopics).map((topic) => ({
    topic,
    token: eventBus.subscribe(topic, update)
  }))

  onBeforeUnmount(() => {
    subscriptions.forEach(({ topic, token }) => eventBus.unsubscribe(topic, token))
  })

  return { isLoading, currentProgress }
}
