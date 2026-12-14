import { useSideBar } from '../../../../src/composables/piniaStores'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'

describe('useSideBar', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
  })

  describe('initial state', () => {
    it('should have "isSideBarOpen" as "false"', () => {
      getWrapper({
        setup: (instance) => {
          expect(instance.isSideBarOpen).toBeFalsy()
        }
      })
    })
    it('should have "sideBarActivePanel" as "null"', () => {
      getWrapper({
        setup: (instance) => {
          expect(instance.sideBarActivePanel).toBeNull()
        }
      })
    })
  })
  describe('open', () => {
    it('should set "isSideBarOpen" to "true"', () => {
      getWrapper({
        setup: (instance) => {
          instance.openSideBar()
          expect(instance.isSideBarOpen).toBeTruthy()
        }
      })
    })
    it('should set "sideBarActivePanel" to "null"', () => {
      getWrapper({
        setup: (instance) => {
          instance.openSideBar()
          expect(instance.sideBarActivePanel).toBeNull()
        }
      })
    })
  })
  describe('close', () => {
    it('should set "isSideBarOpen" to "false"', () => {
      getWrapper({
        setup: (instance) => {
          instance.closeSideBar()
          expect(instance.isSideBarOpen).toBeFalsy()
        }
      })
    })
    it('should set "sideBarActivePanel" to "null"', () => {
      getWrapper({
        setup: (instance) => {
          instance.closeSideBar()
          expect(instance.sideBarActivePanel).toBeNull()
        }
      })
    })
  })
  describe('toggle', () => {
    it('should toggle "isSideBarOpen" back and forth', () => {
      getWrapper({
        setup: (instance) => {
          expect(instance.isSideBarOpen).toBeFalsy()
          instance.toggleSideBar()
          expect(instance.isSideBarOpen).toBeTruthy()
          instance.toggleSideBar()
          expect(instance.isSideBarOpen).toBeFalsy()
        }
      })
    })
    it('should not influence "sideBarActivePanel"', () => {
      getWrapper({
        setup: (instance) => {
          expect(instance.sideBarActivePanel).toBeNull()
          instance.setActiveSideBarPanel('SomePanel')
          expect(instance.sideBarActivePanel).toBe('SomePanel')
          instance.toggleSideBar()
          expect(instance.sideBarActivePanel).toBe('SomePanel')
        }
      })
    })
  })
  describe('openSideBarPanel', () => {
    it('should set "isSideBarOpen" to "true"', () => {
      getWrapper({
        setup: (instance) => {
          instance.openSideBarPanel('SomePanel')
          expect(instance.isSideBarOpen).toBeTruthy()
        }
      })
    })
    it('should set "sideBarActivePanel" to provided value', () => {
      getWrapper({
        setup: (instance) => {
          instance.openSideBarPanel('SomePanel')
          expect(instance.sideBarActivePanel).toBe('SomePanel')
        }
      })
    })
  })

  describe('persistence', () => {
    it('ignores an open state stored by earlier versions', () => {
      window.localStorage.setItem('oc_sideBarOpen', 'true')
      getWrapper({
        setup: (instance) => {
          expect(instance.isSideBarOpen).toBeFalsy()
        }
      })
    })
    it('does not store the open state', async () => {
      getWrapper({
        setup: (instance) => {
          instance.openSideBar()
        }
      })
      await nextTick()
      expect(window.localStorage.length).toBe(0)
    })
  })
  describe('focusSidebar', () => {
    afterEach(() => {
      document.body.innerHTML = ''
    })
    function renderSidebar() {
      const sidebar = document.createElement('div')
      sidebar.id = 'app-sidebar'
      sidebar.tabIndex = -1
      const button = document.createElement('button')
      sidebar.append(button)
      document.body.append(sidebar)
      return { sidebar, button }
    }

    it('focuses the sidebar', async () => {
      const { sidebar } = renderSidebar()
      const store = useSideBar()
      await store.focusSidebar()
      expect(document.activeElement).toBe(sidebar)
    })
    it('keeps a focus inside the sidebar', async () => {
      const { button } = renderSidebar()
      button.focus()
      const store = useSideBar()
      await store.focusSidebar()
      expect(document.activeElement).toBe(button)
    })
  })
})

function getWrapper({ setup }: { setup: (instance: ReturnType<typeof useSideBar>) => void }) {
  return {
    wrapper: getComposableWrapper(
      () => {
        const instance = useSideBar()
        setup(instance)
      },
      { pluginOptions: { pinia: false } }
    )
  }
}
