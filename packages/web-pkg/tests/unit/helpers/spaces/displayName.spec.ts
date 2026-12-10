import { getSpaceDisplayName } from '../../../../src/helpers/spaces/displayName'

describe('getSpaceDisplayName', () => {
  const $gettext = (msg: string) => msg

  it('returns "Personal" for the personal space', () => {
    expect(getSpaceDisplayName({ driveType: 'personal', name: 'Alice' }, $gettext)).toBe('Personal')
  })
  it('returns the name of any other space', () => {
    expect(getSpaceDisplayName({ driveType: 'project', name: 'Marketing' }, $gettext)).toBe(
      'Marketing'
    )
  })
})
