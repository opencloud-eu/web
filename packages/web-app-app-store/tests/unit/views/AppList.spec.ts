import { createMemoryHistory, createRouter } from 'vue-router'
import { nextTick } from 'vue'
import { SortDir } from '@opencloud-eu/design-system/helpers'
import { SortFilterChip } from '@opencloud-eu/web-pkg'
import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import AppList from '../../../src/views/AppList.vue'
import { useAppsStore } from '../../../src/piniaStores'
import { App } from '../../../src/types'
import { APPID } from '../../../src/appid'

function createApp(id: string, name: string): App {
  const version = { version: '1.0.0', url: `https://example.com/${id}.zip` }
  return {
    id,
    name,
    subtitle: '',
    authors: [],
    official: false,
    tags: [],
    screenshots: [],
    resources: [],
    requiresSetup: false,
    versions: [version],
    mostRecentVersion: version,
    repository: { name: 'repo', url: 'https://example.com/apps.json' }
  }
}

const apps = [createApp('com.example.first', 'First'), createApp('com.example.second', 'Second')]

describe('AppList', () => {
  let wrapper: Awaited<ReturnType<typeof getWrapper>>

  afterEach(() => {
    wrapper.unmount()
    window.localStorage.clear()
  })

  it('focuses the link of the last opened app when coming back from its details', async () => {
    wrapper = await getWrapper({ lastOpenedAppId: 'com.example.second' })
    expect(document.activeElement).toBe(
      wrapper.find('a[href="/app-store/app/com.example.second"]').element
    )
    expect(useAppsStore().lastOpenedAppId).toBeUndefined()
  })

  it('does not focus any app without a last opened app', async () => {
    wrapper = await getWrapper()
    expect(wrapper.findAll('a[href^="/app-store/app/"]')).toHaveLength(apps.length)
    expect(document.activeElement).toBe(document.body)
  })

  it('sorts the apps by the picked sorting', async () => {
    wrapper = await getWrapper()
    const sortChip = wrapper.findComponent(SortFilterChip)
    expect(sortChip.props()).toMatchObject({ sortBy: 'name', sortDir: SortDir.Asc })
    expect(getAppLinks()).toEqual([
      '/app-store/app/com.example.first',
      '/app-store/app/com.example.second'
    ])

    sortChip.vm.$emit('sort', { sortBy: 'name', sortDir: SortDir.Desc })
    await nextTick()
    expect(sortChip.props()).toMatchObject({ sortBy: 'name', sortDir: SortDir.Desc })
    expect(getAppLinks()).toEqual([
      '/app-store/app/com.example.second',
      '/app-store/app/com.example.first'
    ])
  })

  function getAppLinks() {
    return wrapper.findAll('a[href^="/app-store/app/"]').map((link) => link.attributes('href'))
  }
})

async function getWrapper({ lastOpenedAppId }: { lastOpenedAppId?: string } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/app-store/list', name: `${APPID}-list`, component: {} },
      { path: '/app-store/app/:appId', name: `${APPID}-details`, component: {} }
    ]
  })
  await router.push({ name: `${APPID}-list` })

  const plugins = defaultPlugins()
  const appsStore = useAppsStore()
  appsStore.apps = apps
  appsStore.lastOpenedAppId = lastOpenedAppId

  return mount(AppList, {
    attachTo: document.body,
    global: { plugins: [...plugins, router], provide: { $router: router } }
  })
}
