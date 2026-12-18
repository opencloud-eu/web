import { shallowMount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import ApplicationLayout from '../../../src/layouts/ApplicationLayout.vue'

const mockState = vi.hoisted(() => ({
  embedModeEnabled: false,
  isLoading: false,
  currentProgress: null as number | null
}))

vi.mock('@opencloud-eu/web-pkg', async () => {
  const { computed, defineComponent, ref } = await import('vue')

  return {
    AppLoadingSpinner: defineComponent({ template: '<div />' }),
    CustomComponentTarget: defineComponent({
      name: 'CustomComponentTarget',
      props: {
        extensionPoint: { type: Object, default: undefined },
        componentProps: { type: Object, default: undefined }
      },
      template: '<div />'
    }),
    progressBarExtensionPoint: { id: 'progress-bar', extensionType: 'customComponent' },
    useActiveApp: () => ref('files'),
    useEmbedMode: () => ({ isEnabled: computed(() => mockState.embedModeEnabled) }),
    useExtensionRegistry: () => ({ requestExtensions: vi.fn(() => []) }),
    useRouteMeta: () => ref('user'),
    useSpacesLoading: () => ({ areSpacesLoading: ref(false) }),
    useNavItems: () => ({ navItems: ref([]) })
  }
})

vi.mock('@vueuse/core', async (importOriginal) => {
  const { ref } = await import('vue')

  return {
    ...(await importOriginal<typeof import('@vueuse/core')>()),
    useElementSize: () => ({ height: ref(60) })
  }
})

vi.mock('@opencloud-eu/design-system/composables', async () => {
  const { ref } = await import('vue')

  return {
    useIsMobile: () => ({ isTablet: ref(false) })
  }
})

vi.mock('vue3-gettext', () => ({
  useGettext: () => ({ $gettext: (text: string) => text })
}))

vi.mock('../../../src/components/Topbar/TopBar.vue', () => ({
  default: { template: '<div />' }
}))
vi.mock('../../../src/components/MessageBar.vue', () => ({
  default: { template: '<div />' }
}))
vi.mock('../../../src/components/SidebarNav/SidebarNav.vue', () => ({
  default: { template: '<div />' }
}))
vi.mock('../../../src/components/UploadInfo.vue', () => ({
  default: { template: '<div />' }
}))
vi.mock('../../../src/components/AppFloatingActionButton.vue', () => ({
  default: { template: '<div />' }
}))
vi.mock('../../../src/composables/loadingState', async () => {
  const { ref } = await import('vue')

  return {
    useLoadingState: () => ({
      isLoading: ref(mockState.isLoading),
      currentProgress: ref(mockState.currentProgress)
    })
  }
})
vi.mock('../../../src/extensionPoints', () => ({
  snackbarExtensionPoint: { id: 'snackbar', extensionType: 'customComponent' }
}))

function mountApplication() {
  return shallowMount(ApplicationLayout, {
    global: {
      components: { RouterView: defineComponent({ template: '<div />' }) }
    }
  })
}

describe('Application layout', () => {
  afterEach(() => {
    mockState.embedModeEnabled = false
    mockState.isLoading = false
    mockState.currentProgress = null
  })

  it('hands the loading state to the progress bar', () => {
    mockState.isLoading = true
    mockState.currentProgress = 40

    const wrapper = mountApplication()

    const progressBar = wrapper
      .findAllComponents({ name: 'CustomComponentTarget' })
      .find((target) => target.props('extensionPoint').id === 'progress-bar')

    expect(progressBar.props('componentProps')).toEqual({ progress: 40, active: true })
  })

  it('tells progress bars the height of the header', () => {
    const wrapper = mountApplication()

    expect(wrapper.get('#global-progress-bar').attributes('style')).toContain(
      '--oc-progress-bar-topbar-offset-y: 60px'
    )
  })

  it('keeps snackbars near the viewport bottom outside embed mode', () => {
    const wrapper = mountApplication()

    expect(wrapper.find('.snackbars').classes()).toContain('bottom-[20px]')
    expect(wrapper.find('.snackbars').classes()).not.toContain('bottom-[70px]')
  })

  it('moves snackbars above embed actions in embed mode', () => {
    mockState.embedModeEnabled = true

    const wrapper = mountApplication()

    expect(wrapper.find('.snackbars').classes()).toContain('bottom-[70px]')
    expect(wrapper.find('.snackbars').classes()).not.toContain('bottom-[20px]')
  })
})
