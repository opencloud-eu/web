import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import AppDetailsInfo from '../../../src/components/AppDetailsInfo.vue'
import { App } from '../../../src/types'

describe('AppDetailsInfo', () => {
  it('renders all rows', () => {
    const { wrapper } = getWrapper()
    expect(getRows(wrapper)).toEqual([
      ['Author', 'OpenCloud GmbH'],
      ['Version', '2.0.0'],
      ['Requires', 'OpenCloud 6.0.0+'],
      ['Setup', 'Additional setup required'],
      ['Resources', 'GitHub']
    ])
  })
  it('omits the setup row if the app needs no additional setup', () => {
    const { wrapper } = getWrapper({ requiresSetup: false })
    expect(getRows(wrapper).map(([label]) => label)).not.toContain('Setup')
  })
  it('renders the supported OpenCloud version range', () => {
    const { wrapper } = getWrapper({
      mostRecentVersion: {
        version: '2.0.0',
        url: 'https://example.com/app.zip',
        minOpenCloud: '6.0.0',
        maxOpenCloud: '7.5.0'
      }
    })
    expect(getRows(wrapper)).toContainEqual(['Requires', 'OpenCloud 6.0.0 – 7.5.0'])
  })
  it('omits rows without a value', () => {
    const { wrapper } = getWrapper({
      authors: [],
      resources: [],
      requiresSetup: false,
      mostRecentVersion: { version: '2.0.0', url: 'https://example.com/app.zip' }
    })
    expect(getRows(wrapper)).toEqual([['Version', '2.0.0']])
  })
})

function getRows(wrapper: ReturnType<typeof getWrapper>['wrapper']) {
  return wrapper
    .findAll('.app-details-info-row')
    .map((row) => [row.find('dt').text(), row.find('dd').text()])
}

function getWrapper(app: Partial<App> = {}) {
  return {
    wrapper: mount(AppDetailsInfo, {
      props: {
        app: {
          ...mock<App>(),
          authors: [{ name: 'OpenCloud GmbH' }],
          resources: [{ label: 'GitHub', url: 'https://github.com/opencloud-eu' }],
          requiresSetup: true,
          mostRecentVersion: {
            version: '2.0.0',
            url: 'https://example.com/app.zip',
            minOpenCloud: '6.0.0'
          },
          ...app
        }
      },
      global: { plugins: [...defaultPlugins()] }
    })
  }
}
