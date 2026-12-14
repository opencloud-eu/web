import { z } from 'zod'

export interface SettingsValue {
  identifier: {
    bundle: string
    extension: string
    setting: string
  }
  value: {
    accountUuid: string
    bundleId: string
    id: string
    resource: {
      type: string
    }
    settingId: string
    boolValue?: boolean
    listValue?: {
      values: {
        stringValue: string
      }[]
    }
    collectionValue?: {
      values: {
        key: string
        boolValue: boolean
      }[]
    }
    stringValue?: string
  }
}

// the server leaves out what is empty or false, like every protobuf message as JSON
const SettingsSingleChoiceOptionSchema = z.looseObject({
  value: z.looseObject({ stringValue: z.string().default('') }),
  displayValue: z.string().default(''),
  default: z.boolean().optional()
})

const SettingsMultiChoiceCollectionOptionSchema = z.looseObject({
  value: z.looseObject({
    boolValue: z.looseObject({ default: z.boolean().optional() }).default({})
  }),
  key: z.string(),
  displayValue: z.string().default(''),
  attribute: z.literal('disabled').optional()
})

const SettingsBundleSettingSchema = z.looseObject({
  description: z.string().default(''),
  displayName: z.string().default(''),
  id: z.string(),
  name: z.string(),
  resource: z.looseObject({ type: z.string().default('') }).default({ type: '' }),
  singleChoiceValue: z
    .looseObject({ options: z.array(SettingsSingleChoiceOptionSchema).default([]) })
    .optional(),
  multiChoiceCollectionValue: z
    .looseObject({ options: z.array(SettingsMultiChoiceCollectionOptionSchema).default([]) })
    .optional(),
  boolValue: z.record(z.string(), z.unknown()).optional()
})

export const SettingsBundleSchema = z.looseObject({
  displayName: z.string().default(''),
  extension: z.string().default(''),
  id: z.string(),
  name: z.string(),
  resource: z.looseObject({ type: z.string().default('') }).default({ type: '' }),
  settings: z.array(SettingsBundleSettingSchema).default([]),
  type: z.string().default(''),
  roleId: z.string().optional()
})

export const SettingsBundlesListSchema = z.looseObject({
  bundles: z.array(SettingsBundleSchema).default([])
})

export type SettingsSingleChoiceOption = z.infer<typeof SettingsSingleChoiceOptionSchema>
type SettingsBundleSetting = z.infer<typeof SettingsBundleSettingSchema>
export type SettingsBundle = z.infer<typeof SettingsBundleSchema>

export interface LanguageOption {
  label: string
  value: string
}

/** IDs of notifications setting bundles */
enum SettingsNotificationBundle {
  ShareCreated = '872d8ef6-6f2a-42ab-af7d-f53cc81d7046',
  ShareRemoved = 'd7484394-8321-4c84-9677-741ba71e1f80',
  ShareExpired = 'e1aa0b7c-1b0f-4072-9325-c643c89fee4e',
  SpaceShared = '694d5ee1-a41c-448c-8d14-396b95d2a918',
  SpaceUnshared = '26c20e0e-98df-4483-8a77-759b3a766af0',
  SpaceMembershipExpired = '7275921e-b737-4074-ba91-3c2983be3edd',
  SpaceDisabled = 'eb5c716e-03be-42c6-9ed1-1105d24e109f',
  SpaceDeleted = '094ceca9-5a00-40ba-bb1a-bbc7bccd39ee',
  PostprocessingStepFinished = 'fe0a3011-d886-49c8-b797-33d02fa426ef',
  ScienceMeshInviteTokenGenerated = 'b441ffb1-f5ee-4733-a08f-48d03f6e7f22'
}

/** IDs of email notifications setting bundles */
enum SettingsEmailNotificationBundle {
  EmailSendingInterval = '08dec2fe-3f97-42a9-9d1b-500855e92f25'
}

// We need the type specified here because e.g. includes method would otherwise complain about it
export const SETTINGS_NOTIFICATION_BUNDLE_IDS: string[] = [
  SettingsNotificationBundle.ShareCreated,
  SettingsNotificationBundle.ShareRemoved,
  SettingsNotificationBundle.ShareExpired,
  SettingsNotificationBundle.SpaceShared,
  SettingsNotificationBundle.SpaceUnshared,
  SettingsNotificationBundle.SpaceMembershipExpired,
  SettingsNotificationBundle.SpaceDisabled,
  SettingsNotificationBundle.SpaceDeleted,
  SettingsNotificationBundle.PostprocessingStepFinished,
  SettingsNotificationBundle.ScienceMeshInviteTokenGenerated
]

export const SETTINGS_EMAIL_NOTIFICATION_BUNDLE_IDS: string[] = [
  SettingsEmailNotificationBundle.EmailSendingInterval
]

/** the option of a single choice setting that is set, or its first one */
export function getSelectedSingleChoiceOption(
  setting: SettingsBundleSetting,
  valueList: SettingsValue[]
) {
  const options = setting.singleChoiceValue?.options ?? []
  const { value } = valueList.find((v) => v.identifier.setting === setting.name) || {}
  return options.find((o) => o.value.stringValue === value?.stringValue) ?? options[0]
}

function getMultiChoiceCollectionDefaultValue(setting: SettingsBundleSetting) {
  if (setting.multiChoiceCollectionValue) {
    return setting.multiChoiceCollectionValue.options.reduce<Record<string, boolean>>(
      (acc, curr) => {
        acc[curr.key] = curr.value.boolValue.default

        return acc
      },
      {}
    )
  }

  const error = new Error('Unsupported setting value')

  console.error(error)

  return null
}

/** the choices of a multi choice setting that are set, or their defaults */
export function getMultiChoiceCollectionValue(
  setting: SettingsBundleSetting,
  valueList: SettingsValue[]
): Record<string, boolean> | null {
  const { value } = valueList.find((v) => v.identifier.setting === setting.name) || {}

  if (!value) {
    return getMultiChoiceCollectionDefaultValue(setting)
  }

  if (value.collectionValue) {
    return setting.multiChoiceCollectionValue.options.reduce<Record<string, boolean>>(
      (acc, curr) => {
        const val = value.collectionValue.values.find((v) => v.key === curr.key)

        if (val) {
          acc[curr.key] = val.boolValue
          return acc
        }

        acc[curr.key] = curr.value.boolValue.default
        return acc
      },
      {}
    )
  }

  return null
}
