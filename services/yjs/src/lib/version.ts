import packageJson from '../../package.json' with { type: 'json' }

/** The server's own version, from its `package.json`. */
export const SERVER_VERSION = packageJson.version

/**
 * Stateless message that tells a connection which version of the Yjs server
 * it talks to. A client that needs a newer server carries on without
 * collaboration instead of running into what this one does not do.
 *
 * The prefix has to match `SERVER_VERSION_MESSAGE_PREFIX` in the client.
 */
const SERVER_VERSION_MESSAGE_PREFIX = '_oc_server_version:'

export function encodeServerVersionMessage(version: string): string {
  return SERVER_VERSION_MESSAGE_PREFIX + version
}
