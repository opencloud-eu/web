import {
  getSelectedSingleChoiceOption,
  SettingsBundleSchema,
  SettingsBundlesListSchema,
  SettingsValue
} from '../../../src/helpers/settings'

// the server leaves out what is empty or false
const bundle = {
  id: 'bundle',
  name: 'accounts',
  extension: 'opencloud-accounts',
  settings: [
    {
      id: 'interval',
      name: 'email-sending-interval-options',
      displayName: 'Email sending interval',
      singleChoiceValue: {
        options: [
          { value: { stringValue: 'instant' }, default: true, displayValue: 'Instant' },
          { value: { stringValue: 'daily' }, displayValue: 'Daily' }
        ]
      },
      resource: { type: 'TYPE_USER' }
    },
    {
      id: 'events',
      name: 'events',
      multiChoiceCollectionValue: {
        options: [{ value: { boolValue: {} }, key: 'mail', displayValue: 'Mail' }]
      }
    }
  ]
}

describe('settings', () => {
  describe('SettingsBundlesListSchema', () => {
    it('reads the bundles of a response', () => {
      const { bundles } = SettingsBundlesListSchema.parse({ bundles: [bundle] })

      expect(bundles.map(({ extension }) => extension)).toEqual(['opencloud-accounts'])
    })
    it('has no bundles when the server leaves them out', () => {
      expect(SettingsBundlesListSchema.parse({}).bundles).toEqual([])
    })
  })

  describe('SettingsBundleSchema', () => {
    it('reads a bundle and fills in what the server left out', () => {
      const { settings, displayName } = SettingsBundleSchema.parse(bundle)

      expect(displayName).toBe('')
      expect(settings[0].description).toBe('')
      expect(settings[0].singleChoiceValue.options[1].value.stringValue).toBe('daily')
      expect(settings[1].resource.type).toBe('')
      expect(settings[1].multiChoiceCollectionValue.options[0].value.boolValue.default).toBe(
        undefined
      )
    })
    it('keeps what it does not know', () => {
      const parsed = SettingsBundleSchema.parse({ ...bundle, something: 'else' })
      expect(parsed.something).toBe('else')
    })
    it('refuses a bundle without an id', () => {
      expect(() => SettingsBundleSchema.parse({ name: 'accounts' })).toThrow()
    })
  })
  describe('getSelectedSingleChoiceOption', () => {
    const [setting] = SettingsBundleSchema.parse(bundle).settings

    it('returns the option that is set', () => {
      const values = [
        { identifier: { setting: setting.name }, value: { stringValue: 'daily' } }
      ] as SettingsValue[]
      expect(getSelectedSingleChoiceOption(setting, values).displayValue).toBe('Daily')
    })
    it('returns the first option if none is set', () => {
      expect(getSelectedSingleChoiceOption(setting, []).displayValue).toBe('Instant')
    })
  })
})
