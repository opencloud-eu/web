import packageJson from '../../../package.json' with { type: 'json' }
import { encodeServerVersionMessage, SERVER_VERSION } from '../../../src/lib/version.ts'

describe('SERVER_VERSION', () => {
  it('is the version of the package', () => {
    expect(SERVER_VERSION).toBe(packageJson.version)
  })
})

describe('encodeServerVersionMessage', () => {
  it('prefixes the version', () => {
    expect(encodeServerVersionMessage('1.2.3')).toBe('_oc_server_version:1.2.3')
  })
})
