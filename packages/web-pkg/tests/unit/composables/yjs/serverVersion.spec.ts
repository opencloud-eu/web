import { describe, expect, it } from 'vitest'
import {
  decodeServerVersionMessage,
  isYjsServerCompatible,
  MIN_YJS_SERVER_VERSION,
  UNANNOUNCED_YJS_SERVER_VERSION
} from '../../../../src/composables/yjs/serverVersion'

describe('decodeServerVersionMessage', () => {
  it('returns the version of a server version message', () => {
    expect(decodeServerVersionMessage('_oc_server_version:1.2.3')).toBe('1.2.3')
  })

  it('returns null for any other payload', () => {
    expect(decodeServerVersionMessage('_oc_identity:{"id":"u1"}')).toBeNull()
    expect(decodeServerVersionMessage('_oc_seed_granted')).toBeNull()
  })
})

describe('isYjsServerCompatible', () => {
  it('accepts the minimum version and newer ones', () => {
    expect(isYjsServerCompatible(MIN_YJS_SERVER_VERSION)).toBe(true)
    expect(isYjsServerCompatible('99.0.0')).toBe(true)
  })

  it('rejects older versions', () => {
    expect(isYjsServerCompatible('0.9.0')).toBe(false)
  })

  it('rejects a prerelease of the minimum version', () => {
    expect(isYjsServerCompatible(`${MIN_YJS_SERVER_VERSION}-rc.1`)).toBe(false)
  })

  it('rejects a version that cannot be compared', () => {
    expect(isYjsServerCompatible('not-a-version')).toBe(false)
  })

  it('takes a server that announces no version for the last one that did not', () => {
    expect(isYjsServerCompatible(null)).toBe(isYjsServerCompatible(UNANNOUNCED_YJS_SERVER_VERSION))
  })
})
