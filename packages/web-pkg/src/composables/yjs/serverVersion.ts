import { compareVersions } from '../../utils'

/**
 * Stateless message through which the Yjs server announces its version once a
 * connection is set up. Mirrors `SERVER_VERSION_MESSAGE_PREFIX` in
 * `services/yjs/src/lib/version.ts`, keep the two in sync.
 */
export const SERVER_VERSION_MESSAGE_PREFIX = '_oc_server_version:'

/**
 * The oldest Yjs server this client collaborates through. Raise it when the
 * client starts to rely on something only a newer server does.
 */
export const MIN_YJS_SERVER_VERSION = '1.1.1'

/**
 * What a server that announces no version is taken for: servers announce their
 * version since the release after this one.
 */
export const UNANNOUNCED_YJS_SERVER_VERSION = '1.1.1'

/** The version in a server version message, or null for any other payload. */
export function decodeServerVersionMessage(payload: string): string | null {
  if (!payload.startsWith(SERVER_VERSION_MESSAGE_PREFIX)) return null
  return payload.slice(SERVER_VERSION_MESSAGE_PREFIX.length)
}

/**
 * Whether this client can collaborate through a Yjs server of the given
 * version, null for a server that announced none. A version that can't be
 * compared counts as too old.
 */
export function isYjsServerCompatible(version: string | null): boolean {
  return compareVersions(version ?? UNANNOUNCED_YJS_SERVER_VERSION, MIN_YJS_SERVER_VERSION) >= 0
}
