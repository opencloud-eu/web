import { mock } from 'vitest-mock-extended'
import { FederatedConnection } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import ConnectionsPanel from '../../../src/views/ConnectionsPanel.vue'

describe('ConnectionsPanel view', () => {
  it('explains the user and institution columns', () => {
    const { wrapper } = getWrapper()
    const headerHelpers = wrapper.findAll('thead .oc-contextual-helper-stub')

    expect(headerHelpers.map((h) => h.attributes('title'))).toEqual(['User', 'Institution'])
  })
})

function getWrapper() {
  const mocks = defaultComponentMocks()
  const connections = [
    mock<FederatedConnection>({
      id: 'id@example.org',
      display_name: 'Albert',
      mail: 'albert@example.org',
      idp: 'https://example.org'
    })
  ]

  return {
    wrapper: mount(ConnectionsPanel, {
      props: { connections, loading: false },
      global: {
        mocks,
        provide: mocks,
        plugins: [...defaultPlugins()],
        stubs: {
          OcContextualHelper: {
            props: ['title', 'text'],
            template: '<span class="oc-contextual-helper-stub" :title="title" />'
          }
        }
      }
    })
  }
}
