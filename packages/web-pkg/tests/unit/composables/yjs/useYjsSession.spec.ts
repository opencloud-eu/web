// Unit coverage for the Yjs session composable that AppWrapper owns
// on behalf of collaborative apps. It carries the non-trivial branching
// (remote vs local) and a handful of side effects (debounced content reports,
// etag mirror, lifecycle teardown) that aren't exercised by the cucumber e2e
// suites unless we run them through the whole OC + yjs server stack.
//
// We mock HocuspocusProvider so the tests stay hermetic (no network). A tiny
// inline adapter mimics a Y.Text-on-'content' layout; the composable only sees
// the YjsAdapter interface and doesn't care which app produced it.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ref, shallowRef, unref } from 'vue'
import * as Y from 'yjs'
import { Awareness } from 'y-protocols/awareness'
import type { Resource } from '@opencloud-eu/web-client'

import {
  buildYjsRoomName,
  useYjsSession,
  YjsDeniedReason,
  type YjsAdapter,
  type YjsSession
} from '../../../../src/composables/yjs'
import { useAuthStore } from '../../../../src/composables/piniaStores'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'

// vi.hoisted is required so providerInstances is reachable from the hoisted
// vi.mock factory; defining the class outside the factory hits "Cannot access
// before initialization".
interface MockProvider {
  url: string
  name: string
  document: Y.Doc
  awareness: Awareness
  stopped: boolean
  destroy: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
  detach: ReturnType<typeof vi.fn>
  setAwarenessField: ReturnType<typeof vi.fn>
  sendStateless: ReturnType<typeof vi.fn>
  sendToken: ReturnType<typeof vi.fn>
  startSync: ReturnType<typeof vi.fn>
  openedWithTokens: (string | undefined)[]
  triggerSynced(): void
  triggerOpen(): Promise<void>
  triggerStatus(status: string): void
  triggerAuthFailed(reason: string): void
  triggerAuthenticated(): void
  triggerStateless(payload: string): void
}

// `relay` turns the mock into a tiny in-memory server: doc updates and
// awareness fields travel between same-room providers with the given delays.
const { providerInstances, relay } = vi.hoisted(() => {
  return {
    providerInstances: [] as MockProvider[],
    // `grantHolders` mirrors the Yjs server's grant registry (see
    // `services/yjs/src/lib/grants.ts`): one holder per room and key, stored
    // under `grantSlot`. `seedGrantOnly` plays a server from before the
    // generic grants, which ignores every other request.
    relay: {
      enabled: false,
      docDelayMs: 0,
      awarenessDelayMs: 0,
      grantHolders: new Map<string, { socketId: string; arg?: string }>(),
      seedGrantOnly: false
    }
  }
})

// Lets a test require a newer Yjs server than the last one that announces no
// version, which the client itself does not yet.
const { requiredServerVersion } = vi.hoisted(() => ({
  requiredServerVersion: { value: null as string | null }
}))

vi.mock('../../../../src/composables/yjs/serverVersion', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../../../src/composables/yjs/serverVersion')>()
  const { compareVersions } = await import('../../../../src/utils')
  return {
    ...actual,
    isYjsServerCompatible(version: string | null) {
      if (requiredServerVersion.value === null) return actual.isYjsServerCompatible(version)
      return version !== null && compareVersions(version, requiredServerVersion.value) >= 0
    }
  }
})

vi.mock('@hocuspocus/provider', async () => {
  const Yjs = await import('yjs')
  const { Awareness: AwarenessImpl } = await import('y-protocols/awareness')
  class MockHocuspocusProvider {
    url: string
    name: string
    document: Y.Doc
    awareness: Awareness
    stopped = false
    // Mirrors the real provider, which destroys its own awareness. A bare spy
    // would hide a double-destroy in the session's cleanup.
    destroy = vi.fn(() => {
      this.stopped = true
      this.awareness.destroy()
    })
    disconnect = vi.fn(() => {
      this.stopped = true
    })
    // Present on the real provider and load-bearing: without it, doc updates
    // after a disconnect keep queueing in the websocket's `messageQueue`.
    detach = vi.fn()
    setAwarenessField = vi.fn((field: string, value: unknown) => {
      if (!relay.enabled) return
      this.awareness.setLocalStateField(field, value)
      const clientId = this.document.clientID
      setTimeout(() => {
        const state = { ...this.awareness.getLocalState() }
        for (const peer of this.peers()) peer.awareness.states.set(clientId, state)
      }, relay.awarenessDelayMs)
    })
    // The client asks the server for a grant. The answer comes from the
    // server, not from a peer, so it does not depend on `relay.enabled`. It
    // travels the same socket as a doc update, so it carries the same delay; a
    // delay of 0 answers synchronously, which keeps every latency-agnostic
    // test on a single `flushPromises`.
    sendStateless = vi.fn((payload: string) => {
      const prefix = '_oc_grant_request:'
      const releasePrefix = '_oc_grant_release:'
      const isSeed = payload === '_oc_seed_request'
      const socketId = String(this.document.clientID)
      if (relay.seedGrantOnly && !isSeed) return
      if (payload.startsWith(releasePrefix)) {
        const [name, arg] = payload.slice(releasePrefix.length).split(':')
        const slot = `${this.name}|${name}`
        const holder = relay.grantHolders.get(slot)
        if (holder?.socketId === socketId && holder.arg === arg) relay.grantHolders.delete(slot)
        return
      }
      if (!isSeed && !payload.startsWith(prefix)) return
      const key = isSeed ? 'seed' : payload.slice(prefix.length)
      const [name, arg] = key.split(':')
      const slot = `${this.name}|${name}`
      const answer = () => {
        if (this.stopped) return
        const holder = relay.grantHolders.get(slot)
        // The server settles a recovery once the room holds its etag, and
        // sends the room's updates before the grant. So settled means the
        // requester has the rewrite too.
        const isSettled =
          holder?.arg !== undefined && this.document.getMap('_oc_meta').get('etag') === holder.arg
        const granted = !holder || isSettled || holder.socketId === socketId
        if (granted) relay.grantHolders.set(slot, { socketId, arg })
        const verdict = granted ? 'granted' : 'denied'
        const answerPayload = isSeed ? `_oc_seed_${verdict}` : `_oc_grant_${verdict}:${key}`
        this._opts.onStateless?.({ payload: answerPayload })
      }
      if (relay.docDelayMs === 0) {
        answer()
        return
      }
      setTimeout(answer, relay.docDelayMs)
    })
    sendToken = vi.fn(() => Promise.resolve())
    startSync = vi.fn()
    openedWithTokens: (string | undefined)[] = []
    private _opts: any
    constructor(opts: any) {
      this.url = opts.url
      this.name = opts.name
      this.document = opts.document
      this.awareness = new AwarenessImpl(opts.document)
      this._opts = opts
      providerInstances.push(this as MockProvider & MockHocuspocusProvider)

      // Remote updates carry the provider as origin, like the real one.
      this.document.on('update', (update: Uint8Array, origin: unknown) => {
        if (!relay.enabled || origin === this || this.stopped) return
        setTimeout(() => {
          for (const peer of this.peers()) {
            if (peer.document.isDestroyed) continue
            Yjs.applyUpdate(peer.document, update, peer)
          }
        }, relay.docDelayMs)
      })
    }
    private peers(): MockHocuspocusProvider[] {
      return providerInstances.filter(
        (p) => p !== (this as unknown as MockProvider) && p.name === this.name && !p.stopped
      ) as unknown as MockHocuspocusProvider[]
    }
    triggerSynced() {
      this._opts.onSynced?.({ state: true })
    }
    triggerStatus(status: string) {
      this._opts.onStatus?.({ status })
    }
    // Like the real `onOpen`: the token goes out once the getter resolves.
    async triggerOpen() {
      this._opts.onStatus?.({ status: 'connected' })
      this.openedWithTokens.push(await this._opts.token())
    }
    triggerAuthFailed(reason: string) {
      this._opts.onAuthenticationFailed?.({ reason })
    }
    triggerAuthenticated() {
      this._opts.onAuthenticated?.({ scope: 'read-write' })
    }
    triggerStateless(payload: string) {
      this._opts.onStateless?.({ payload })
    }
  }
  return { HocuspocusProvider: MockHocuspocusProvider }
})

const SHARED_TEXT_KEY = 'content'
const testAdapter: YjsAdapter = {
  hydrate(ydoc: Y.Doc, content: string) {
    const yText = ydoc.getText(SHARED_TEXT_KEY)
    if (yText.length > 0) return
    if (!content) return
    ydoc.transact(() => {
      yText.insert(0, content)
    }, 'hydrate')
  },
  serialize(ydoc: Y.Doc): string {
    return ydoc.getText(SHARED_TEXT_KEY).toString()
  },
  hasContent(ydoc: Y.Doc): boolean {
    return ydoc.getText(SHARED_TEXT_KEY).length > 0
  },
  reset(ydoc: Y.Doc) {
    const yText = ydoc.getText(SHARED_TEXT_KEY)
    if (yText.length === 0) return
    yText.delete(0, yText.length)
  }
}

// Mirrors the real Tiptap adapter's defining property: serialize(hydrate(x))
// is not x. Here a trailing newline stands in for Tiptap's markdown
// renormalisation (`* a` becoming `- a`, and so on).
const normalizingAdapter: YjsAdapter = {
  ...testAdapter,
  serialize(ydoc: Y.Doc): string {
    return `${ydoc.getText(SHARED_TEXT_KEY).toString()}\n`
  }
}

function makeResource(overrides: Partial<Resource> = {}): Resource {
  return {
    id: 'storage$space!item-1',
    etag: 'etag-initial',
    ...overrides
  } as Resource
}

function setupSession({
  currentContent = '',
  yjsServerUrl = undefined as string | undefined,
  resource = makeResource(),
  adapter = testAdapter as YjsAdapter,
  enabled = true,
  isReadOnly = false,
  forceLocal = false,
  hasUnsavedChanges = false,
  // Mirrors what AppWrapper does with a reported etag: it writes it back into
  // the resource it passes in. Off by default so most tests can assert on the
  // callback alone, on for the ones about what that write-back does to the
  // staleness checks that read `resource.etag`.
  mirrorEtagToResource = false,
  renewToken = vi.fn(() => Promise.resolve(true))
} = {}) {
  const resourceRef = ref(resource)
  const adapterRef = shallowRef(adapter)
  const enabledRef = ref(enabled)
  const isReadOnlyRef = ref(isReadOnly)
  const hasUnsavedChangesRef = ref(hasUnsavedChanges)
  const contentRef = ref(currentContent)
  const onContentChange = vi.fn()
  const onConflict = vi.fn()
  const onServerContentChange = vi.fn()
  const onEtagChange = vi.fn((etag: string) => {
    if (!mirrorEtagToResource) return
    resourceRef.value = { ...unref(resourceRef), etag } as Resource
  })
  const onExternalUpdate = vi.fn()
  const authService = { renewToken }
  let session: YjsSession

  const wrapper = getComposableWrapper(
    () => {
      session = useYjsSession({
        resource: resourceRef,
        currentContent: contentRef,
        enabled: enabledRef,
        isReadOnly: isReadOnlyRef,
        forceLocal,
        adapter: adapterRef,
        documentPrefix: 'test-app',
        onContentChange,
        onServerContentChange,
        onEtagChange,
        hasUnsavedChanges: hasUnsavedChangesRef,
        onConflict,
        onExternalUpdate
      })
    },
    {
      provide: { $authService: authService },
      pluginOptions: {
        piniaOptions: {
          configState: { options: { yjsServerUrl } },
          // The session only goes to the Yjs server for a signed-in user;
          // without a token it deliberately stays in local mode.
          authState: { accessToken: 'access-token' }
        }
      }
    }
  )

  return {
    wrapper,
    resourceRef,
    adapterRef,
    enabledRef,
    isReadOnlyRef,
    hasUnsavedChangesRef,
    contentRef,
    onContentChange,
    onServerContentChange,
    onEtagChange,
    onConflict,
    onExternalUpdate,
    authService,
    get session() {
      return session
    },
    get ydoc() {
      return unref(session.ydoc)
    }
  }
}

/** Key of `relay.grantHolders`. */
function grantSlot(provider: MockProvider, key: string) {
  return `${provider.name}|${key.split(':')[0]}`
}

/** Someone else holds the grant, as far as the mock server is concerned. */
function grantElsewhere(provider: MockProvider, key: string) {
  relay.grantHolders.set(grantSlot(provider, key), { socketId: 'a-peer', arg: key.split(':')[1] })
}

/** The seed requests a provider sent, without its other grant requests. */
function seedRequests(provider: MockProvider) {
  return provider.sendStateless.mock.calls.filter(([payload]) => payload === '_oc_seed_request')
}

function silenceConsoleError() {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
}

beforeEach(() => {
  providerInstances.length = 0
  relay.enabled = false
  relay.docDelayMs = 0
  relay.awarenessDelayMs = 0
  relay.grantHolders.clear()
  relay.seedGrantOnly = false
  requiredServerVersion.value = null
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useYjsSession — enabled gate', () => {
  // Regression: hydration seeds the Y.Doc from `currentContent`. The caller
  // knows the file id (and therefore the room name) before it has fetched the
  // file body, so starting the session eagerly would hydrate — and publish to
  // every peer — an empty document.
  it('does not start, and does not hydrate from empty content, until enabled', async () => {
    const s = setupSession({ currentContent: '', enabled: false })
    await flushPromises()
    expect(s.ydoc).toBeNull()

    s.contentRef.value = 'content fetched later'
    s.enabledRef.value = true
    await flushPromises()

    expect(s.ydoc).toBeTruthy()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('content fetched later')
  })
})

describe('useYjsSession — room name', () => {
  const yjsServerUrl = 'wss://example.test/yjs'

  it('keys the room on the prefix, resource id and web version', async () => {
    setupSession({ yjsServerUrl, resource: makeResource({ id: 'storage$space!item-1' }) })
    await flushPromises()
    const webVersion = process.env.PACKAGE_VERSION || '0.0.0'
    expect(providerInstances[0].name).toBe(`test-app::storage$space!item-1:${webVersion}`)
  })

  it('falls back to 0.0.0 when no web version is available', () => {
    expect(
      buildYjsRoomName({
        documentPrefix: 'test-app',
        fileId: 'storage$space!item-1',
        webVersion: ''
      })
    ).toBe('test-app::storage$space!item-1:0.0.0')
  })

  it('builds the same room name for equal versions', () => {
    const roomA = buildYjsRoomName({
      documentPrefix: 'test-app',
      fileId: 'storage$space!item-1',
      webVersion: '7.4.0'
    })
    const roomB = buildYjsRoomName({
      documentPrefix: 'test-app',
      fileId: 'storage$space!item-1',
      webVersion: '7.4.0'
    })
    expect(roomA).toBe(roomB)
  })

  it('builds different room names for different versions', () => {
    const roomA = buildYjsRoomName({
      documentPrefix: 'test-app',
      fileId: 'storage$space!item-1',
      webVersion: '7.4.0'
    })
    const roomB = buildYjsRoomName({
      documentPrefix: 'test-app',
      fileId: 'storage$space!item-1',
      webVersion: '7.5.0'
    })
    expect(roomA).not.toBe(roomB)
  })

  // `fileId` is the real composite id for everyone: plain WebDAV resources set
  // it to `id`, and a share recipient gets it from `remoteItem.id`.
  it('puts owner and share recipient in the same room', async () => {
    setupSession({
      yjsServerUrl,
      resource: makeResource({ id: 'storage$space!item-1', fileId: 'storage$space!item-1' })
    })
    setupSession({
      yjsServerUrl,
      resource: makeResource({ id: 'storage$space!item-1', fileId: 'storage$space!item-1' })
    })
    await flushPromises()

    expect(providerInstances[0].name).toBe(providerInstances[1].name)
  })

  // Regression: for the recipient of a *directly* shared file the resource is
  // the share root, so `buildIncomingShareResource` puts the per-recipient
  // share-jail mount id in `id` and the real file id in `fileId`. Keying on `id`
  // gave every recipient a private room - and because both sides still reported
  // `connected`, a 409 was silently retried over the other side's write instead
  // of raising a conflict.
  it('keys a directly shared file on the real file id, not the share mount', async () => {
    // The owner, straight from WebDAV.
    setupSession({
      yjsServerUrl,
      resource: makeResource({ id: 'storage$space!item-1', fileId: 'storage$space!item-1' })
    })
    // The recipient: share-jail mount as `id`, real file id as `fileId`.
    setupSession({
      yjsServerUrl,
      resource: makeResource({
        id: 'sharejail$sharejail!share-abc',
        fileId: 'storage$space!item-1',
        remoteItemId: 'storage$space!item-1'
      })
    })
    await flushPromises()

    const webVersion = process.env.PACKAGE_VERSION || '0.0.0'
    expect(providerInstances[1].name).toBe(`test-app::storage$space!item-1:${webVersion}`)
    expect(providerInstances[0].name).toBe(providerInstances[1].name)
  })
})

describe('useYjsSession — local mode (no yjsServerUrl)', () => {
  it('reports status "local" and does not construct a HocuspocusProvider', async () => {
    const s = setupSession({ currentContent: 'hello' })
    await flushPromises()
    expect(providerInstances).toHaveLength(0)
    expect(unref(s.session.status)).toBe('local')
  })

  it('hydrates the Y.Doc from currentContent without asking a server', async () => {
    const s = setupSession({ currentContent: 'hello local' })
    await flushPromises()

    expect(s.ydoc).toBeTruthy()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('hello local')
  })

  it('exposes a real Awareness instance and no provider', async () => {
    const s = setupSession({ currentContent: 'x' })
    await flushPromises()
    expect(unref(s.session.awareness)).toBeInstanceOf(Awareness)
    expect(unref(s.session.provider)).toBeNull()
    expect(unref(s.session.isReady)).toBe(true)
  })
})

describe('useYjsSession — vault resources', () => {
  it('stays local and does not construct a HocuspocusProvider even when yjsServerUrl is set', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      resource: makeResource({ isInVault: true }),
      currentContent: 'vault content'
    })
    await flushPromises()

    expect(providerInstances).toHaveLength(0)
    expect(unref(s.session.status)).toBe('local')
    expect(unref(s.session.provider)).toBeNull()
  })
})

describe('useYjsSession — forced local mode', () => {
  it('does not construct a HocuspocusProvider even when yjsServerUrl is set', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      forceLocal: true,
      isReadOnly: true,
      currentContent: 'Grüße'
    })
    await flushPromises()

    expect(providerInstances).toHaveLength(0)
    expect(unref(s.session.status)).toBe('local')
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('Grüße')
    expect(unref(s.session.isReady)).toBe(true)
  })
})

describe('useYjsSession — failed hydration', () => {
  const META_KEY = '_oc_meta'
  const throwingAdapter: YjsAdapter = {
    ...testAdapter,
    hydrate() {
      throw new Error('adapter blew up')
    }
  }

  beforeEach(silenceConsoleError)

  // The doc stays empty but the file on disk does not, and the etag we hold
  // still matches it. An editable empty editor would let the first keystroke
  // autosave over the real content with a valid If-Match and no conflict, so
  // the session locks instead of only surfacing an error.
  it('locks the session read-only instead of mounting an editable empty doc', async () => {
    const s = setupSession({ currentContent: 'the real file body', adapter: throwingAdapter })
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('')
    expect(unref(s.session.isLockedForReload)).toBe(true)
    expect(unref(s.session.error)).toBeTruthy()
  })

  // Still releases the gate: AppWrapper keeps its loading screen up until
  // `isReady`, so leaving it false would replace the error with an eternal
  // spinner.
  it('still releases the loading gate', async () => {
    const s = setupSession({ currentContent: 'the real file body', adapter: throwingAdapter })
    await flushPromises()

    expect(unref(s.session.isReady)).toBe(true)
  })

  // The announce tells read-only peers to drop their private copy. Left
  // standing after a throw, it promises content that never arrives and every
  // viewer stares at a blank room. The lock also closes the socket, which
  // makes the server pass the grant to another writer.
  it('withdraws the seeding announce so another peer can seed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'the real file body',
      adapter: throwingAdapter
    })
    await flushPromises()

    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(s.ydoc!.getMap(META_KEY).get('hydrated')).toBeUndefined()
  })
})

describe('useYjsSession — remote mode (yjsServerUrl set)', () => {
  it('constructs a HocuspocusProvider with the configured URL', async () => {
    setupSession({ yjsServerUrl: 'wss://example.test/yjs' })
    await flushPromises()
    expect(providerInstances).toHaveLength(1)
    expect(providerInstances[0].url).toBe('wss://example.test/yjs')
    expect(providerInstances[0].setAwarenessField).toHaveBeenCalledWith('user', {})
  })

  it('takes its own identity from the server', async () => {
    setupSession({ yjsServerUrl: 'wss://example.test/yjs' })
    await flushPromises()

    providerInstances[0].triggerStateless(
      '_oc_identity:{"id":"u1","name":"Alice","color":"#123456"}'
    )

    expect(providerInstances[0].setAwarenessField).toHaveBeenCalledWith('user', {
      id: 'u1',
      name: 'Alice',
      color: '#123456'
    })
  })

  it('ignores a malformed identity message', async () => {
    setupSession({ yjsServerUrl: 'wss://example.test/yjs' })
    await flushPromises()
    providerInstances[0].setAwarenessField.mockClear()

    providerInstances[0].triggerStateless('_oc_identity:{not json')
    providerInstances[0].triggerStateless('_oc_identity:{"name":"no id"}')

    expect(providerInstances[0].setAwarenessField).not.toHaveBeenCalled()
  })

  // Regression: hydration used to be decided by an awareness election that
  // counted every peer, but a read-only client never seeds - the server
  // rejects its writes, it only hydrates a private copy. Whenever a viewer
  // held the lower clientID the editor deferred to it and nobody seeded: a
  // blank editor over a file that is not blank, one keystroke away from being
  // saved over the real content. The server now decides, and it never grants
  // to a read-only connection.
  it('seeds an empty room while a read-only peer is connected', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'the real file body'
    })
    await flushPromises()

    providerInstances[0].awareness.states.set(s.ydoc!.clientID - 1, {
      user: { id: 'viewer', name: 'Margaret Hamilton' }
    })

    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the real file body')
  })

  it('asks the server for permission before seeding', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'the real file body'
    })
    await flushPromises()

    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(providerInstances[0].sendStateless).toHaveBeenCalledWith('_oc_seed_request')
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the real file body')
  })

  it('seeds against a server from before the generic grants', async () => {
    relay.seedGrantOnly = true
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'the real file body'
    })
    await flushPromises()

    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the real file body')
    expect(unref(s.session.isReady)).toBe(true)
  })

  // The peer that holds the grant is seeding, and its body is on the way.
  it('does not seed when the server denies the grant', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'the real file body'
    })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'seed')

    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('')
    expect(unref(s.session.isReady)).toBe(true)
  })

  // Regression: a reconnect inside the seed wait started a second hydration
  // next to the one still waiting, and the first one never settled.
  it('asks again when the socket reconnects inside the seed wait, and seeds once', async () => {
    vi.useFakeTimers()
    relay.docDelayMs = 100
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'the file body'
    })
    await flushPromises()

    providerInstances[0].triggerSynced()
    await vi.advanceTimersByTimeAsync(20)
    providerInstances[0].triggerSynced()
    await vi.advanceTimersByTimeAsync(1_000)
    await flushPromises()

    expect(seedRequests(providerInstances[0])).toHaveLength(2)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the file body')
    expect(unref(s.session.isReady)).toBe(true)
  })

  it('never asks for a grant on a read-only client', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'the file body',
      isReadOnly: true
    })
    await flushPromises()

    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(providerInstances[0].sendStateless).not.toHaveBeenCalled()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the file body')
  })

  // Seeding is a first-entry decision. A reconnect re-fires `onSynced`; an
  // empty doc at that point is one the user emptied, not an unseeded room.
  it('does not seed again on a mid-session reconnect into an emptied doc', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'the file body'
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()

    const yText = s.ydoc!.getText(SHARED_TEXT_KEY)
    yText.delete(0, yText.length)
    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(seedRequests(providerInstances[0])).toHaveLength(1)
    expect(yText.toString()).toBe('')
  })

  // Mid-session the caller's content is the serialized doc, not a fresh fetch,
  // so a reconnect must not recover the room from it.
  it('does not run the drift check on a mid-session reconnect', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'the file body'
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()

    s.ydoc!.getMap('_oc_meta').set('etag', 'etag-moved-on')
    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(seedRequests(providerInstances[0])).toHaveLength(1)
    expect(s.ydoc!.getMap('_oc_meta').get('isStale')).toBeUndefined()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the file body')
  })

  // A reconnect must not reset the save baseline to the whole doc: peer edits
  // that just synced in were never reported, so stamping them as saved would
  // let the peer drop its dirty flag with the edit unwritten.
  it('keeps the reported baseline across a mid-session reconnect', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'seed',
      resource: makeResource({ etag: 'a' })
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()

    s.ydoc!.getText(SHARED_TEXT_KEY).insert(4, ' ours')
    vi.advanceTimersByTime(400)
    await flushPromises()

    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    peer.getText(SHARED_TEXT_KEY).insert(0, 'theirs ')
    const peerClock = Y.decodeStateVector(Y.encodeStateVector(peer)).get(peer.clientID)
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))
    providerInstances[0].triggerSynced()
    await flushPromises()

    s.resourceRef.value = makeResource({ etag: 'b' })
    await flushPromises()

    const stamped = s.ydoc!.getMap('_oc_meta').get('savedStateVector') as Uint8Array
    expect(Y.decodeStateVector(stamped).get(peer.clientID) ?? 0).toBeLessThan(peerClock)
  })

  it('does not hydrate until onSynced fires (remote waits for the server)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'should-only-land-after-sync'
    })
    await flushPromises()
    vi.advanceTimersByTime(500)
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('')
    expect(unref(s.session.isReady)).toBe(false)

    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('should-only-land-after-sync')
    expect(unref(s.session.isReady)).toBe(true)
  })

  it('surfaces an auth failure as an error and releases the loading gate', async () => {
    silenceConsoleError()
    const s = setupSession({ yjsServerUrl: 'wss://example.test/yjs' })
    await flushPromises()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()

    expect(unref(s.session.error)?.message).toContain('Your session expired')
    expect(unref(s.session.isReady)).toBe(true)
  })

  // A refused room is not a verdict on write permission: the caller derives
  // read-only from the resource's own permissions, and the server's Graph
  // probe can disagree with it (a version skew between the two is enough).
  // Locking the editor over that took a working document away from the user.
  it.each([
    YjsDeniedReason.TokenInvalid,
    YjsDeniedReason.AccessDenied,
    YjsDeniedReason.MalformedDocument,
    YjsDeniedReason.ServerError,
    'something-we-never-shipped'
  ])('continues locally instead of locking read-only on %s', async (reason) => {
    silenceConsoleError()
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'my important notes'
    })
    await flushPromises()
    providerInstances[0].triggerAuthFailed(reason)
    await flushPromises()

    expect(unref(s.session.isLockedForReload)).toBe(false)
    expect(unref(s.session.error)).not.toBeNull()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('my important notes')
  })

  // The reason codes exist so the message can name the actual cause. An
  // expired token is a "reload me", a denial is not.
  it('tells an expired token apart from a denied document', async () => {
    silenceConsoleError()
    const expired = setupSession({ yjsServerUrl: 'wss://example.test/yjs' })
    await flushPromises()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()

    const denied = setupSession({ yjsServerUrl: 'wss://example.test/yjs' })
    await flushPromises()
    providerInstances[1].triggerAuthFailed(YjsDeniedReason.AccessDenied)
    await flushPromises()

    expect(unref(expired.session.error)?.message).not.toBe(unref(denied.session.error)?.message)
  })

  // Regression: the gate was released on an empty Y.Doc, so an expired token
  // rendered the user's document as a blank page next to a toast. They had
  // just fetched the file over WebDAV, so showing it is neither a leak nor a
  // guess - and a blank editor reads exactly like data loss.
  it('still shows the file after an auth failure', async () => {
    silenceConsoleError()
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'my important notes'
    })
    await flushPromises()
    providerInstances[0].triggerAuthFailed('token expired')
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('my important notes')
  })

  // Regression: the local hydration above was added without stopping the
  // provider. `permissionDeniedHandler` leaves `shouldConnect` true, so the
  // socket keeps retrying - and an attempt that later succeeded would merge the
  // locally seeded copy into a room already holding the same content,
  // duplicating the document for every peer.
  it('stops retrying after an auth failure, so the local copy cannot merge back', async () => {
    silenceConsoleError()
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'my important notes'
    })
    await flushPromises()
    providerInstances[0].triggerAuthFailed('token expired')
    await flushPromises()

    expect(providerInstances[0].disconnect).toHaveBeenCalled()
    // Detached as well as disconnected. A disconnected-but-attached provider
    // still takes every doc update through `send()` into the websocket's
    // `messageQueue`, where nothing ever drains it.
    expect(providerInstances[0].detach).toHaveBeenCalled()
    // The session is dead, so it must not keep claiming to be connected -
    // callers gate conflict reconciliation on that.
    expect(unref(s.session.status)).toBe('disconnected')
    expect(unref(s.session.isReady)).toBe(true)
  })

  // A token expiring mid-session leaves a live, populated document. Re-entering
  // the hydration path there would re-run the etag-drift check and could start
  // a recovery against a room this client has just left.
  it('does not re-run hydration when the token expires mid-session', async () => {
    silenceConsoleError()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'seeded body',
      resource: makeResource({ etag: 'etag-new' })
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()
    expect(unref(s.session.isReady)).toBe(true)

    // The room's etag drifts away from ours, which the drift check would act on.
    s.ydoc!.getMap('_oc_meta').set('etag', 'etag-old')
    providerInstances[0].triggerAuthFailed('token expired')
    await flushPromises()

    const meta = s.ydoc!.getMap('_oc_meta')
    expect(meta.get('isStale')).toBeUndefined()
    expect(meta.get('etag')).toBe('etag-old')
  })
})

// A token that expired while the regular renewal could not run (device asleep,
// tab frozen) gets refused on reconnect, see #3938.
describe('useYjsSession — token renewal', () => {
  const yjsServerUrl = 'wss://example.test/yjs'

  async function setupLiveSession(options: Parameters<typeof setupSession>[0] = {}) {
    const s = setupSession({ yjsServerUrl, currentContent: 'my notes', ...options })
    await flushPromises()
    providerInstances[0].triggerStatus('connected')
    providerInstances[0].triggerAuthenticated()
    providerInstances[0].triggerSynced()
    await flushPromises()
    return s
  }

  function pendingRenewal() {
    let finish: (isRenewed: boolean) => void = () => undefined
    const renewToken = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve
        })
    )
    return { renewToken, finish: (isRenewed: boolean) => finish(isRenewed) }
  }

  it('renews a refused token and authenticates again', async () => {
    silenceConsoleError()
    const s = await setupLiveSession()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()

    expect(s.authService.renewToken).toHaveBeenCalledOnce()
    expect(providerInstances[0].sendToken).toHaveBeenCalledOnce()
    expect(providerInstances[0].startSync).toHaveBeenCalledOnce()
    expect(providerInstances[0].disconnect).not.toHaveBeenCalled()
    expect(unref(s.session.error)).toBeNull()
  })

  it('leaves authentication to the reconnect when the socket is down', async () => {
    silenceConsoleError()
    const s = await setupLiveSession()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    providerInstances[0].triggerStatus('disconnected')
    await flushPromises()

    expect(s.authService.renewToken).toHaveBeenCalledOnce()
    expect(providerInstances[0].sendToken).not.toHaveBeenCalled()
    expect(providerInstances[0].disconnect).not.toHaveBeenCalled()
    expect(unref(s.session.error)).toBeNull()
  })

  it('ignores refusals of the old token while renewing', async () => {
    silenceConsoleError()
    const renewal = pendingRenewal()
    const s = await setupLiveSession({ renewToken: renewal.renewToken })
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()
    renewal.finish(true)
    await flushPromises()

    expect(renewal.renewToken).toHaveBeenCalledOnce()
    expect(providerInstances[0].disconnect).not.toHaveBeenCalled()
    expect(unref(s.session.error)).toBeNull()
  })

  it('gives up when the renewal fails', async () => {
    silenceConsoleError()
    const s = await setupLiveSession({
      renewToken: vi.fn(() => Promise.resolve(false))
    })
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()

    expect(unref(s.session.error)?.message).toContain('Your session expired')
    expect(providerInstances[0].disconnect).toHaveBeenCalled()
    expect(providerInstances[0].detach).toHaveBeenCalled()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('my notes')
  })

  it('gives up when the renewal throws', async () => {
    silenceConsoleError()
    const s = await setupLiveSession({
      renewToken: vi.fn(() => Promise.reject(new Error('renewal failed')))
    })
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()

    expect(unref(s.session.error)?.message).toContain('Your session expired')
    expect(providerInstances[0].disconnect).toHaveBeenCalled()
  })

  it('gives up when the renewed token is refused as well', async () => {
    silenceConsoleError()
    const s = await setupLiveSession()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()

    expect(s.authService.renewToken).toHaveBeenCalledOnce()
    expect(unref(s.session.error)?.message).toContain('Your session expired')
    expect(providerInstances[0].disconnect).toHaveBeenCalled()
  })

  it('renews again once a token was accepted in between', async () => {
    silenceConsoleError()
    const s = await setupLiveSession()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()
    providerInstances[0].triggerAuthenticated()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()

    expect(s.authService.renewToken).toHaveBeenCalledTimes(2)
    expect(unref(s.session.error)).toBeNull()
  })

  it('does not reconnect a session that was torn down while renewing', async () => {
    silenceConsoleError()
    const renewal = pendingRenewal()
    const s = await setupLiveSession({ renewToken: renewal.renewToken })
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()
    s.wrapper.unmount()
    renewal.finish(true)
    await flushPromises()

    expect(providerInstances[0].sendToken).not.toHaveBeenCalled()
  })

  it('reads connecting until the server accepts the renewed token', async () => {
    silenceConsoleError()
    const renewal = pendingRenewal()
    const s = await setupLiveSession({ renewToken: renewal.renewToken })
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()
    expect(unref(s.session.status)).toBe('connecting')

    renewal.finish(true)
    await flushPromises()
    expect(unref(s.session.status)).toBe('connecting')

    providerInstances[0].triggerAuthenticated()
    expect(unref(s.session.status)).toBe('connected')
  })

  it('reads connecting while the socket reconnects during the renewal', async () => {
    silenceConsoleError()
    const renewal = pendingRenewal()
    const s = await setupLiveSession({ renewToken: renewal.renewToken })
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    providerInstances[0].triggerStatus('disconnected')
    void providerInstances[0].triggerOpen()
    await flushPromises()
    expect(unref(s.session.status)).toBe('connecting')

    renewal.finish(true)
    await flushPromises()
    providerInstances[0].triggerAuthenticated()
    expect(unref(s.session.status)).toBe('connected')
  })

  // Regression: the reconnect sent the old token, and its late refusal ended
  // the session although the renewal had succeeded.
  it('sends only the renewed token on a reconnect during the renewal', async () => {
    silenceConsoleError()
    const renewal = pendingRenewal()
    const s = await setupLiveSession({ renewToken: renewal.renewToken })
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    providerInstances[0].triggerStatus('disconnected')
    void providerInstances[0].triggerOpen()
    await flushPromises()
    expect(providerInstances[0].openedWithTokens).toEqual([])

    useAuthStore().accessToken = 'renewed-token'
    renewal.finish(true)
    await flushPromises()

    expect(providerInstances[0].openedWithTokens).toEqual(['renewed-token'])
    expect(providerInstances[0].sendToken).not.toHaveBeenCalled()
    providerInstances[0].triggerAuthenticated()
    expect(unref(s.session.status)).toBe('connected')
    expect(unref(s.session.error)).toBeNull()
  })

  it('does not touch a session that was replaced while the renewal failed', async () => {
    silenceConsoleError()
    const renewal = pendingRenewal()
    const s = await setupLiveSession({ renewToken: renewal.renewToken })
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()
    s.enabledRef.value = false
    await flushPromises()
    renewal.finish(false)
    await flushPromises()

    expect(unref(s.session.error)).toBeNull()
  })

  it.each([YjsDeniedReason.AccessDenied, YjsDeniedReason.ServerError])(
    'does not renew the token on %s',
    async (reason) => {
      silenceConsoleError()
      const s = await setupLiveSession()
      providerInstances[0].triggerAuthFailed(reason)
      await flushPromises()

      expect(s.authService.renewToken).not.toHaveBeenCalled()
      expect(unref(s.session.error)).not.toBeNull()
    }
  )

  it('does not renew the token of an opening connect', async () => {
    silenceConsoleError()
    const s = setupSession({ yjsServerUrl })
    await flushPromises()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    await flushPromises()

    expect(s.authService.renewToken).not.toHaveBeenCalled()
    expect(unref(s.session.error)?.message).toContain('Your session expired')
  })
})

describe('useYjsSession — unreachable Yjs server', () => {
  const yjsServerUrl = 'wss://example.test/yjs'

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  // Regression: a server that never answers produces neither `onSynced` nor
  // `onAuthenticationFailed`. The provider just kept retrying, so `isReady`
  // never flipped and `AppWrapper` sat on its loading screen forever - one
  // typo in `yjsServerUrl` took every editor in the deployment offline.
  it('keeps the gate shut while the connect is still in flight', async () => {
    const s = setupSession({ yjsServerUrl, currentContent: 'the file body' })
    await flushPromises()
    vi.advanceTimersByTime(9_000)
    await flushPromises()

    expect(unref(s.session.isReady)).toBe(false)
  })

  it('falls back to a local session once the connect times out', async () => {
    silenceConsoleError()
    const s = setupSession({ yjsServerUrl, currentContent: 'the file body' })
    await flushPromises()
    vi.advanceTimersByTime(11_000)
    await flushPromises()

    // Editable and hydrated rather than a blank page behind a spinner.
    expect(unref(s.session.isReady)).toBe(true)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the file body')
    expect(unref(s.session.status)).toBe('disconnected')
    expect(unref(s.session.error)).toBeTruthy()
    // Read-only would be wrong here: there is nothing stopping the user from
    // saving, the file just does not sync.
    expect(unref(s.session.isLockedForReload)).toBe(false)
    // Stopped retrying, but not destroyed - the editor binds to its awareness.
    expect(providerInstances[0].disconnect).toHaveBeenCalled()
    // Detached too, so the updates the user keeps typing are dropped instead of
    // piling up in the websocket's `messageQueue`.
    expect(providerInstances[0].detach).toHaveBeenCalled()
    expect(providerInstances[0].destroy).not.toHaveBeenCalled()
  })

  it('does not fall back once the server answered in time', async () => {
    const s = setupSession({ yjsServerUrl, currentContent: 'the file body' })
    await flushPromises()
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(20_000)
    await flushPromises()

    expect(unref(s.session.error)).toBeNull()
    expect(providerInstances[0].disconnect).not.toHaveBeenCalled()
  })

  it('does not fall back once authentication already failed', async () => {
    silenceConsoleError()
    const s = setupSession({ yjsServerUrl })
    await flushPromises()
    providerInstances[0].triggerAuthFailed(YjsDeniedReason.TokenInvalid)
    vi.advanceTimersByTime(20_000)
    await flushPromises()

    // The auth reason survives: the timeout must not overwrite it with its own
    // "server could not be reached" message.
    expect(unref(s.session.error)?.message).toContain('Your session expired')
    // Auth failure disconnects too (see below), so exactly one disconnect - the
    // timeout did not add a second.
    expect(providerInstances[0].disconnect).toHaveBeenCalledOnce()
  })
})

describe('useYjsSession — Yjs server version', () => {
  const yjsServerUrl = 'wss://example.test/yjs'
  const AUTOSAVE_REQUEST = '_oc_grant_request:autosave'

  async function connect(s: ReturnType<typeof setupSession>) {
    await flushPromises()
    providerInstances[0].triggerStatus('connected')
    providerInstances[0].triggerSynced()
    await flushPromises()
    return s
  }

  async function announce(version: string) {
    providerInstances[0].triggerStateless(`_oc_server_version:${version}`)
    await flushPromises()
  }

  function expectLocalFallback(s: ReturnType<typeof setupSession>) {
    expect(unref(s.session.isReady)).toBe(true)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the file body')
    expect(unref(s.session.status)).toBe('disconnected')
    expect(unref(s.session.error)?.message).toContain('The collaboration server is outdated')
    expect(providerInstances[0].disconnect).toHaveBeenCalled()
    expect(providerInstances[0].detach).toHaveBeenCalled()
  }

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  it('collaborates through a server that announces no version', async () => {
    const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))

    expect(unref(s.session.isReady)).toBe(true)
    expect(unref(s.session.error)).toBeNull()
    expect(providerInstances[0].disconnect).not.toHaveBeenCalled()
  })

  it('collaborates through a server that announces a newer version', async () => {
    const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))
    await announce('1.2.0')

    expect(unref(s.session.error)).toBeNull()
    expect(providerInstances[0].disconnect).not.toHaveBeenCalled()
  })

  it('carries on without collaboration on a server that announces an older version', async () => {
    silenceConsoleError()
    const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))
    await announce('1.0.0')

    expectLocalFallback(s)
  })

  it('carries on without collaboration on a server that announces something else', async () => {
    silenceConsoleError()
    const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))
    await announce('not-a-version')

    expectLocalFallback(s)
  })

  describe('when the client needs a newer server than one that announces none', () => {
    beforeEach(() => {
      requiredServerVersion.value = '2.0.0'
    })

    it('waits for the version after the sync', async () => {
      const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))

      expect(unref(s.session.isReady)).toBe(false)
      expect(providerInstances[0].sendStateless).not.toHaveBeenCalledWith(AUTOSAVE_REQUEST)

      await announce('2.0.0')

      expect(unref(s.session.isReady)).toBe(true)
      expect(unref(s.session.error)).toBeNull()
      expect(providerInstances[0].sendStateless).toHaveBeenCalledWith(AUTOSAVE_REQUEST)
    })

    it('does not wait for a version announced before the sync', async () => {
      const s = setupSession({ yjsServerUrl, currentContent: 'the file body' })
      await flushPromises()
      await announce('2.0.0')
      await connect(s)

      expect(unref(s.session.isReady)).toBe(true)
      expect(unref(s.session.error)).toBeNull()
    })

    it('carries on without collaboration on a server that announces an older version', async () => {
      silenceConsoleError()
      const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))
      await announce('1.5.0')

      expectLocalFallback(s)
      expect(providerInstances[0].sendStateless).not.toHaveBeenCalledWith(AUTOSAVE_REQUEST)
    })

    it('carries on without collaboration once a server announced no version in time', async () => {
      silenceConsoleError()
      const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))
      vi.advanceTimersByTime(4_000)
      await flushPromises()

      expect(unref(s.session.isReady)).toBe(false)

      vi.advanceTimersByTime(2_000)
      await flushPromises()

      expectLocalFallback(s)
    })

    it('does not take a socket that closes while waiting for an outdated server', async () => {
      const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))
      providerInstances[0].triggerStatus('disconnected')
      vi.advanceTimersByTime(6_000)
      await flushPromises()

      expect(unref(s.session.error)).toBeNull()
      expect(providerInstances[0].disconnect).not.toHaveBeenCalled()

      await connect(s)
      await announce('2.0.0')

      expect(unref(s.session.isReady)).toBe(true)
      expect(unref(s.session.error)).toBeNull()
    })

    it('carries on without collaboration once the socket closes while waiting and no reconnect follows', async () => {
      silenceConsoleError()
      const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))
      providerInstances[0].triggerStatus('disconnected')
      vi.advanceTimersByTime(9_000)
      await flushPromises()

      expect(unref(s.session.isReady)).toBe(false)

      vi.advanceTimersByTime(2_000)
      await flushPromises()

      expect(unref(s.session.isReady)).toBe(true)
      expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the file body')
      expect(unref(s.session.error)?.message).toContain(
        'The collaboration server could not be reached'
      )
      expect(providerInstances[0].disconnect).toHaveBeenCalled()
    })

    it('checks the version of the server again after a reconnect', async () => {
      silenceConsoleError()
      const s = await connect(setupSession({ yjsServerUrl, currentContent: 'the file body' }))
      await announce('2.0.0')
      providerInstances[0].triggerStatus('disconnected')
      await connect(s)
      await announce('1.5.0')

      // Mid-session the document stays as it is, it just no longer syncs.
      expect(unref(s.session.isReady)).toBe(true)
      expect(unref(s.session.status)).toBe('disconnected')
      expect(unref(s.session.error)?.message).toContain('The collaboration server is outdated')
      expect(providerInstances[0].disconnect).toHaveBeenCalled()
    })
  })
})

describe('useYjsSession — read-only clients', () => {
  // Regression: read-only clients used to skip hydration entirely, so a viewer
  // that opened a file nobody else was editing got a blank document.
  it('hydrates a private copy in local mode', async () => {
    const s = setupSession({ currentContent: 'read me', isReadOnly: true })
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('read me')
  })

  it('hydrates a private copy when the room is empty, without claiming the seeding', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'read me',
      isReadOnly: true
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('read me')
    // The seeding announcement is what makes peers drop their private copy.
    // Only a client that writes to the room may raise it.
    expect(s.ydoc!.getMap('_oc_meta').get('hydrated')).toBeUndefined()
  })

  it('does not hydrate when the room already has content', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'stale local copy',
      isReadOnly: true
    })
    await flushPromises()

    const peer = new Y.Doc()
    peer.getText(SHARED_TEXT_KEY).insert(0, 'from a peer')
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer))

    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('from a peer')
  })

  // A private copy merging with a peer's seeding would duplicate the whole
  // document, so the session is thrown away and rebuilt from the room instead.
  it('rebuilds the session when a peer announces its seeding', async () => {
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'read me',
      isReadOnly: true
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()
    const privateDoc = s.ydoc
    expect(privateDoc!.getText(SHARED_TEXT_KEY).toString()).toBe('read me')

    const peer = new Y.Doc()
    peer.getMap('_oc_meta').set('hydrated', true)
    Y.applyUpdate(privateDoc!, Y.encodeStateAsUpdate(peer))
    await flushPromises()

    expect(s.ydoc).not.toBe(privateDoc)
    expect(privateDoc!.isDestroyed).toBe(true)
    expect(providerInstances).toHaveLength(2)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('')
  })

  it('does not rebuild for a writer that seeds the room itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'write me'
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(s.ydoc!.getMap('_oc_meta').get('hydrated')).toBe(true)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('write me')
    expect(providerInstances).toHaveLength(1)
  })
})

describe('useYjsSession — content reporting', () => {
  it('flags a pending change and reports it right away on flush', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({ currentContent: 'seed' })
    await flushPromises()
    vi.advanceTimersByTime(200)
    await flushPromises()
    s.onContentChange.mockClear()

    s.ydoc!.getText(SHARED_TEXT_KEY).insert(4, ' edit')
    expect(unref(s.session.hasPendingContent)).toBe(true)

    s.session.flushContent()

    expect(s.onContentChange).toHaveBeenLastCalledWith('seed edit')
    expect(unref(s.session.hasPendingContent)).toBe(false)

    // the debounced report doesn't fire a second time
    s.onContentChange.mockClear()
    vi.advanceTimersByTime(500)
    await flushPromises()
    expect(s.onContentChange).not.toHaveBeenCalled()
  })

  it('reports debounced after a user-origin Y.Doc update', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({ currentContent: 'seed' })
    await flushPromises()
    vi.advanceTimersByTime(200)
    await flushPromises()
    s.onContentChange.mockClear()

    s.ydoc!.getText(SHARED_TEXT_KEY).insert(4, ' edit') // no origin = user-typed

    // Nothing reported within the debounce window yet.
    vi.advanceTimersByTime(100)
    await flushPromises()
    expect(s.onContentChange).not.toHaveBeenCalled()

    // 300ms after the last edit, the debounced serialize fires.
    vi.advanceTimersByTime(300)
    await flushPromises()
    expect(s.onContentChange).toHaveBeenLastCalledWith('seed edit')
  })

  // Regression: serialization is not byte-identical to the file it came from
  // (Tiptap renormalises markdown, for one). Reporting the post-hydration
  // state would leave AppWrapper with currentContent !== serverContent, so an
  // untouched file would open dirty: save enabled, unsaved-changes modal on
  // navigate, and an autosave that silently reformats the file.
  it('does NOT report content produced by its own hydration', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({ currentContent: 'seed', adapter: normalizingAdapter })
    await flushPromises()
    vi.advanceTimersByTime(1000)
    await flushPromises()

    // The doc really did get hydrated, and serializing it really would differ
    // from the file — so the absence of a report is the behaviour under test,
    // not a no-op.
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('seed')
    expect(normalizingAdapter.serialize(s.ydoc!)).toBe('seed\n')
    expect(s.onContentChange).not.toHaveBeenCalled()
  })

  // Same failure for anyone who joins an already-hydrated room: the initial
  // sync lands a large update before onSynced, which must not read as an edit.
  it('does NOT report content arriving through the initial sync', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({
      yjsServerUrl: 'wss://example.test/yjs',
      currentContent: 'seed',
      adapter: normalizingAdapter
    })
    await flushPromises()

    // A peer hydrated first; the server ships us its state before onSynced.
    const peer = new Y.Doc()
    peer.getText(SHARED_TEXT_KEY).insert(0, 'from a peer')
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer))

    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(1000)
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('from a peer')
    expect(s.onContentChange).not.toHaveBeenCalled()
  })

  it('reports again once a real edit follows hydration', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({ currentContent: 'seed', adapter: normalizingAdapter })
    await flushPromises()
    vi.advanceTimersByTime(1000)
    await flushPromises()
    expect(s.onContentChange).not.toHaveBeenCalled()

    s.ydoc!.getText(SHARED_TEXT_KEY).insert(4, ' edit')
    vi.advanceTimersByTime(400)
    await flushPromises()
    expect(s.onContentChange).toHaveBeenLastCalledWith('seed edit\n')
  })
})

describe('useYjsSession — stale-state recovery', () => {
  const yjsServerUrl = 'wss://example.test/yjs'
  const META_KEY = '_oc_meta'

  /**
   * Brings a session up in remote mode against a room whose `_oc_meta.etag`
   * predates the file on disk, which is what makes the joining client detect
   * drift and ask for the recovery.
   */
  async function syncIntoStaleRoom({
    currentContent = 'fresh body',
    roomEtag = 'etag-old',
    ourEtag = 'etag-new',
    adapter = testAdapter as YjsAdapter,
    roomContent = 'stale room content',
    isReadOnly = false,
    hasUnsavedChanges = false
  } = {}) {
    const s = setupSession({
      yjsServerUrl,
      currentContent,
      adapter,
      isReadOnly,
      hasUnsavedChanges,
      resource: makeResource({ etag: ourEtag })
    })
    await flushPromises()

    // What the room already holds when we arrive.
    const doc = s.ydoc!
    doc.getText(SHARED_TEXT_KEY).insert(0, roomContent)
    doc.getMap(META_KEY).set('etag', roomEtag)

    providerInstances[0].triggerSynced()
    await flushPromises()
    return s
  }

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    // The grant answer takes a moment, so tests can look inside the wait.
    relay.docDelayMs = 100
  })

  it('asks the server to recover from the etag it fetched when the etag drifted', async () => {
    const s = await syncIntoStaleRoom()

    expect(providerInstances[0].sendStateless).toHaveBeenCalledWith(
      '_oc_grant_request:recover:etag-new'
    )
    // Nothing is written before the answer, and the editor waits for it.
    expect(s.ydoc!.getMap(META_KEY).get('isStale')).toBeUndefined()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('stale room content')
    expect(unref(s.session.isReady)).toBe(false)

    await vi.advanceTimersByTimeAsync(200)

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('fresh body')
    expect(unref(s.session.isReady)).toBe(true)
  })

  // #3429: the client holding the grant is rewriting the room already, a
  // second rewrite would put the body in twice.
  it('leaves the room alone while another client holds the recovery grant', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'fresh body',
      resource: makeResource({ etag: 'etag-new' })
    })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'recover:etag-new')
    const doc = s.ydoc!
    doc.getText(SHARED_TEXT_KEY).insert(0, 'stale room content')
    doc.getMap(META_KEY).set('etag', 'etag-old')
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(doc.getText(SHARED_TEXT_KEY).toString()).toBe('stale room content')
    expect(doc.getMap(META_KEY).get('isStale')).toBeUndefined()
  })

  // The room still shows the old content. With the fresh etag, the first
  // autosave would write it over the external change without a conflict.
  it('takes the room etag when another client holds the recovery grant', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'fresh body',
      resource: makeResource({ etag: 'etag-new' })
    })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'recover:etag-new')
    const doc = s.ydoc!
    doc.getText(SHARED_TEXT_KEY).insert(0, 'stale room content')
    doc.getMap(META_KEY).set('etag', 'etag-old')
    providerInstances[0].triggerSynced()
    await vi.advanceTimersByTimeAsync(200)

    expect(s.onEtagChange).toHaveBeenCalledWith('etag-old')
    expect(unref(s.session.isReady)).toBe(true)
  })

  it('recovers a room flagged for an older body than the one it holds', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'even newer body',
      resource: makeResource({ etag: 'etag-newest' })
    })
    await flushPromises()
    const doc = s.ydoc!
    const meta = doc.getMap(META_KEY)
    doc.getText(SHARED_TEXT_KEY).insert(0, 'stale room content')
    doc.transact(() => {
      meta.set('etag', 'etag-old')
      meta.set('nativeEtag', 'etag-new')
      meta.set('isStale', true)
    })
    providerInstances[0].triggerSynced()
    await vi.advanceTimersByTimeAsync(200)

    expect(doc.getText(SHARED_TEXT_KEY).toString()).toBe('even newer body')
    expect(meta.get('etag')).toBe('etag-newest')
    expect(meta.get('isStale')).toBeUndefined()
  })

  // The server frees a done recovery once it has the rewrite. One that was
  // never done would block every other writer until we leave.
  it('releases a recovery grant it has no use for', async () => {
    const s = await syncIntoStaleRoom()
    // A peer's rewrite for the same etag lands while we wait for the answer.
    s.ydoc!.getMap(META_KEY).set('etag', 'etag-new')
    await vi.advanceTimersByTimeAsync(200)

    expect(providerInstances[0].sendStateless).toHaveBeenCalledWith(
      '_oc_grant_release:recover:etag-new'
    )
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('stale room content')
  })

  it('leaves releasing a done recovery to the server', async () => {
    const s = await syncIntoStaleRoom()
    await vi.advanceTimersByTimeAsync(200)

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('fresh body')
    expect(providerInstances[0].sendStateless).not.toHaveBeenCalledWith(
      expect.stringContaining('_oc_grant_release:')
    )
  })

  // A server from before recovery grants ignores the request. The clients
  // then elect one among themselves, as before the grants.
  it('falls back to an election when the server never answers the recovery request', async () => {
    relay.seedGrantOnly = true
    const s = await syncIntoStaleRoom()

    await vi.advanceTimersByTimeAsync(4_900)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('stale room content')
    expect(unref(s.session.isReady)).toBe(false)

    await vi.advanceTimersByTimeAsync(300)

    const meta = s.ydoc!.getMap(META_KEY)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('fresh body')
    expect(meta.get('etag')).toBe('etag-new')
    expect(meta.get('recoveryClientId')).toBeUndefined()
    expect(unref(s.session.isReady)).toBe(true)
  })

  it('takes the room etag when it loses the election', async () => {
    relay.seedGrantOnly = true
    const s = await syncIntoStaleRoom()
    await vi.advanceTimersByTimeAsync(5_000)

    // A peer that noticed the same write claims after us, so it wins.
    s.ydoc!.getMap(META_KEY).set('recoveryClientId', s.ydoc!.clientID + 1)
    await vi.advanceTimersByTimeAsync(200)

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('stale room content')
    expect(s.onEtagChange).toHaveBeenCalledWith('etag-old')
  })

  // Regression: recovery used to re-seed from whatever the elected peer held
  // at that moment. By then the room has synced its own state in and the
  // debounced serialize has reported it back into `currentContent`, so the
  // recovery published the *stale* body and stamped the fresh etag on it. The
  // next save then overwrote the external writer with a matching If-Match.
  it('re-seeds from the body captured at detection, not from later currentContent', async () => {
    const s = await syncIntoStaleRoom({ currentContent: 'fresh body' })

    // Stands in for the debounced serialize reporting the room's own content
    // back to the caller while recovery is still settling.
    s.contentRef.value = 'stale room content'

    vi.advanceTimersByTime(200)
    await flushPromises()

    const meta = s.ydoc!.getMap(META_KEY)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('fresh body')
    expect(meta.get('isStale')).toBeUndefined()
    expect(meta.get('nativeEtag')).toBeUndefined()
    expect(meta.get('etag')).toBe('etag-new')
  })

  // Regression: reset and hydrate ran as separate transactions, so a mounted
  // editor observed an empty doc in between and padded it with an empty
  // paragraph that survived the re-seed.
  it('never exposes the emptied doc to observers while re-seeding', async () => {
    const s = await syncIntoStaleRoom({ currentContent: 'fresh body' })
    const seen: string[] = []
    const text = s.ydoc!.getText(SHARED_TEXT_KEY)
    text.observe(() => seen.push(text.toString()))

    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(seen).toEqual(['fresh body'])
  })

  // Regression: the election was "lowest awareness clientId wins" over every
  // peer in the room, so a client that never saw the drift - and therefore
  // holds no fresh body - could win and publish its own older copy.
  it('does not re-seed on a peer that did not detect the drift', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'my own older copy',
      resource: makeResource({ etag: 'etag-old' })
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('my own older copy')

    // A peer elsewhere in the room notices the drift and flags it.
    const meta = s.ydoc!.getMap(META_KEY)
    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    peer.transact(() => {
      const peerMeta = peer.getMap(META_KEY)
      peerMeta.set('nativeEtag', 'etag-new')
      peerMeta.set('recoveryEpoch', 1)
      peerMeta.set('isStale', true)
    })
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))
    vi.advanceTimersByTime(200)
    await flushPromises()

    // Untouched: re-seeding here would publish content that predates the
    // external write and then stamp the fresh etag onto it.
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('my own older copy')
    expect(meta.get('isStale')).toBe(true)
  })

  it('does not re-seed on a read-only client', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'viewer copy',
      isReadOnly: true,
      resource: makeResource({ etag: 'etag-new' })
    })
    await flushPromises()
    const doc = s.ydoc!
    doc.getText(SHARED_TEXT_KEY).insert(0, 'stale room content')
    doc.getMap(META_KEY).set('etag', 'etag-old')
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(doc.getText(SHARED_TEXT_KEY).toString()).toBe('stale room content')
    // Its writes never reach the room, so it neither flags nor asks.
    expect(doc.getMap(META_KEY).get('isStale')).toBeUndefined()
    expect(providerInstances[0].sendStateless).not.toHaveBeenCalled()
  })

  // The reset lands before the hydrate, so a throw in between leaves every peer
  // looking at an empty document. Locking stops the autosave from writing that
  // emptiness to disk, and `isStale` stays up so a later joiner retries.
  it('keeps the room flagged and locks the session when re-seeding throws', async () => {
    silenceConsoleError()
    const failingAdapter: YjsAdapter = {
      ...testAdapter,
      hydrate(ydoc: Y.Doc, content: string) {
        if (ydoc.getMap(META_KEY).get('isStale') === true) {
          throw new Error('adapter blew up')
        }
        testAdapter.hydrate(ydoc, content)
      }
    }
    const s = await syncIntoStaleRoom({ adapter: failingAdapter })
    vi.advanceTimersByTime(200)
    await flushPromises()

    const meta = s.ydoc!.getMap(META_KEY)
    expect(meta.get('isStale')).toBe(true)
    expect(unref(s.session.isLockedForReload)).toBe(true)
    expect(unref(s.session.error)).toBeTruthy()
  })

  // Whoever raised the flag may have navigated away mid-recovery, and then
  // nobody would finish. The server releases a leaver's grant, so a joiner
  // holding the body asks for it again.
  it('recovers a room it finds flagged for the body it holds', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'fresh body',
      resource: makeResource({ etag: 'etag-new' })
    })
    await flushPromises()

    const doc = s.ydoc!
    const meta = doc.getMap(META_KEY)
    doc.getText(SHARED_TEXT_KEY).insert(0, 'stale room content')
    doc.transact(() => {
      meta.set('nativeEtag', 'etag-new')
      meta.set('isStale', true)
    })

    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(doc.getText(SHARED_TEXT_KEY).toString()).toBe('fresh body')
    expect(meta.get('isStale')).toBeUndefined()
  })

  // Reset, hydrate and commit are one uninterrupted run, so a peer's update
  // cannot land in between and leave the document half-recovered.
  it('resets, re-seeds and clears the flags without yielding', async () => {
    const seen: string[] = []
    const observingAdapter: YjsAdapter = {
      ...testAdapter,
      hydrate(ydoc: Y.Doc, content: string) {
        const meta = ydoc.getMap(META_KEY)
        // Mid-recovery: the flags are still up, the doc is already wiped.
        seen.push(`isStale=${meta.get('isStale')} content="${testAdapter.serialize(ydoc)}"`)
        testAdapter.hydrate(ydoc, content)
      }
    }

    const s = await syncIntoStaleRoom({ adapter: observingAdapter })
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(seen).toEqual(['isStale=true content=""'])
    const meta = s.ydoc!.getMap(META_KEY)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('fresh body')
    expect(meta.get('isStale')).toBeUndefined()
  })

  // A peer that holds unsaved work must not follow the reset: it arrives as
  // plain CRDT updates and would wipe that work with no warning. Leaving the
  // room keeps the local doc, and the caller surfaces its conflict message.
  it('leaves the room instead of following a recovery that would drop unsaved work', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'my unsaved body',
      resource: makeResource({ etag: 'etag-current' }),
      hasUnsavedChanges: true
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    const doc = s.ydoc!
    // A peer joined, found the file changed on disk and won the recovery.
    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc))
    peer.transact(() => {
      const peerMeta = peer.getMap(META_KEY)
      peerMeta.set('nativeEtag', 'etag-external')
      peerMeta.set('recoveryEpoch', 1)
      peerMeta.set('isStale', true)
    })
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(doc)))
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(unref(s.session.isConflicted)).toBe(true)
    expect(unref(s.session.status)).toBe('disconnected')
    expect(s.onConflict).toHaveBeenCalledTimes(1)
    expect(providerInstances[0].disconnect).toHaveBeenCalled()
    // Detached too, or the doc's update handler keeps feeding the socket.
    expect(providerInstances[0].detach).toHaveBeenCalled()
    // The work is still on screen, and we did not run the recovery ourselves.
    expect(doc.getText(SHARED_TEXT_KEY).toString()).toBe('my unsaved body')
    expect(doc.getMap(META_KEY).get('isStale')).toBe(true)
  })

  // The flip side: nothing to lose, so the peer follows the recovery.
  it('follows a peer recovery when there is no unsaved work', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'room body',
      resource: makeResource({ etag: 'etag-current' })
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    const doc = s.ydoc!
    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc))
    peer.transact(() => {
      const peerMeta = peer.getMap(META_KEY)
      peerMeta.set('nativeEtag', 'etag-external')
      peerMeta.set('recoveryEpoch', 1)
      peerMeta.set('isStale', true)
    })
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(doc)))
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(unref(s.session.isConflicted)).toBe(false)
    expect(unref(s.session.status)).not.toBe('disconnected')
    expect(s.onConflict).not.toHaveBeenCalled()
  })

  // The recovering client detected the drift itself, so it holds the fresh
  // body and there is nothing of its own to lose - dirty or not.
  it('still recovers when it detected the drift itself', async () => {
    const s = await syncIntoStaleRoom({ hasUnsavedChanges: true })
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(unref(s.session.isConflicted)).toBe(false)
    expect(s.onConflict).not.toHaveBeenCalled()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('fresh body')
  })

  // Without the stamp, peers see the recovered body as a remote edit and go
  // dirty over content that is demonstrably on disk - and autosave it back.
  it('stamps the recovery commit as a save', async () => {
    const s = await syncIntoStaleRoom()
    vi.advanceTimersByTime(200)
    await flushPromises()

    const meta = s.ydoc!.getMap(META_KEY)
    expect(meta.get('savedStateVector')).toBeInstanceOf(Uint8Array)
    expect(meta.get('lastSavedAt')).toBeTypeOf('number')
  })

  // The receiving end of that stamp: the recovered body becomes the peer's
  // server content, so it is clean rather than holding a phantom edit.
  it('takes a peer recovery as a save rather than an unsaved change', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'room body',
      resource: makeResource({ etag: 'etag-old' })
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    // A peer holding the fresh body runs the whole recovery: reset, re-seed,
    // commit - exactly what `recoverFromStaleState` writes.
    const doc = s.ydoc!
    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc))
    peer.transact(() => {
      const text = peer.getText(SHARED_TEXT_KEY)
      text.delete(0, text.length)
      text.insert(0, 'recovered body')
      const peerMeta = peer.getMap(META_KEY)
      peerMeta.set('etag', 'etag-new')
      peerMeta.set('savedStateVector', Y.encodeStateVector(peer))
      peerMeta.set('lastSavedAt', Date.now())
    })
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(doc)))
    await flushPromises()

    expect(unref(s.session.isConflicted)).toBe(false)
    expect(s.onEtagChange).toHaveBeenCalledWith('etag-new')
    expect(s.onServerContentChange).toHaveBeenCalledWith('recovered body')
  })

  it('gives up the room only once', async () => {
    const s = setupSession({ yjsServerUrl, currentContent: 'x' })
    await flushPromises()
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    s.session.markConflicted()
    s.session.markConflicted()

    expect(s.onConflict).toHaveBeenCalledTimes(1)
    expect(providerInstances[0].disconnect).toHaveBeenCalledOnce()
  })

  it('never conflicts in local mode', async () => {
    const s = setupSession({ currentContent: 'x' })
    await flushPromises()

    s.session.markConflicted()

    expect(unref(s.session.isConflicted)).toBe(false)
    expect(unref(s.session.status)).toBe('local')
    expect(s.onConflict).not.toHaveBeenCalled()
  })

  /**
   * A session that holds unsaved work and has typed since its last report,
   * plus a peer doc that already carries every one of its ops - the state the
   * room needs in order to be able to delete them.
   */
  async function syncedPeerHoldingOurOps() {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'seed',
      hasUnsavedChanges: true
    })
    await flushPromises()
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    s.ydoc!.getText(SHARED_TEXT_KEY).insert(4, ' ours')
    vi.advanceTimersByTime(400)
    await flushPromises()
    expect(s.onContentChange).toHaveBeenLastCalledWith('seed ours')

    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    return { s, peer }
  }

  /**
   * The room rewriting itself the way a recovery does, on a peer doc: flag,
   * rewrite and commit, all of it while we are not looking.
   */
  function rewriteRoom(peer: Y.Doc, body: string) {
    const peerMeta = peer.getMap(META_KEY)
    peer.transact(() => {
      peerMeta.set('recoveryEpoch', 1)
      peerMeta.set('isStale', true)
    })
    peer.transact(() => {
      const text = peer.getText(SHARED_TEXT_KEY)
      text.delete(0, text.length)
      text.insert(0, body)
    })
    peer.transact(() => {
      peerMeta.delete('isStale')
      peerMeta.set('etag', 'etag-external')
      peerMeta.set('savedStateVector', Y.encodeStateVector(peer))
      peerMeta.set('lastSavedAt', 1)
    })
  }

  /**
   * A reconnect: everything the peer did since we last saw it arrives as one
   * merged update, then the provider reports the sync.
   */
  async function resyncFromPeer(s: ReturnType<typeof setupSession>, peer: Y.Doc) {
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))
    providerInstances[0].triggerSynced()
    await flushPromises()
  }

  // Regression: a client that was offline while a recovery ran gets the whole
  // thing back as one merged update, which Yjs integrates before any observer
  // fires - and which raises and clears `isStale` in one go, so an observer
  // keyed on the flag sees no net change and never reacted at all. The unsaved
  // work was deleted silently and the next autosave wrote over it.
  it('restores unsaved work the room dropped while we were away', async () => {
    const { s, peer } = await syncedPeerHoldingOurOps()
    providerInstances[0].triggerStatus('disconnected')

    rewriteRoom(peer, 'body from a desktop client')
    await resyncFromPeer(s, peer)

    expect(s.onConflict).toHaveBeenCalledTimes(1)
    expect(unref(s.session.isConflicted)).toBe(true)
    expect(providerInstances[0].disconnect).toHaveBeenCalled()
    // The work is back in the doc, so the editor still shows it and the user
    // can copy it out or "Save As".
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('seed ours')
  })

  // The debounce window outlives the restore, so what it eventually reports
  // must be the restored work and never the body the room rewrote itself to.
  it('never reports the rewritten body as our own content', async () => {
    const { s, peer } = await syncedPeerHoldingOurOps()
    providerInstances[0].triggerStatus('disconnected')

    rewriteRoom(peer, 'body from a desktop client')
    await resyncFromPeer(s, peer)
    vi.advanceTimersByTime(400)
    await flushPromises()

    expect(s.onContentChange).not.toHaveBeenCalledWith('body from a desktop client')
    expect(s.onContentChange).toHaveBeenLastCalledWith('seed ours')
  })

  // The rewriting peer's etag would make our next If-Match match what is on
  // disk, so a manual save out of the conflict would overwrite their body.
  it('does not adopt the etag of the peer that rewrote the room', async () => {
    const { s, peer } = await syncedPeerHoldingOurOps()
    providerInstances[0].triggerStatus('disconnected')

    rewriteRoom(peer, 'body from a desktop client')
    await resyncFromPeer(s, peer)
    await flushPromises()

    expect(s.onEtagChange).not.toHaveBeenCalledWith('etag-external')
    expect(s.onServerContentChange).not.toHaveBeenCalled()
  })

  // The work is already gone at this point, so a conflict message telling the
  // user to copy their changes out would be a lie. Lock instead.
  //
  // Also the one path where the re-armed report is not masked by a restore:
  // type observers run before the doc `update` event, so the merged update
  // arms a fresh debounce right after we react to it. Cancelling the pending
  // report alone left the rewritten body reaching the caller as our own.
  it('locks when the dropped work cannot be restored', async () => {
    silenceConsoleError()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    // Unsaved, but never reported: there is no content to restore from.
    const s = setupSession({ yjsServerUrl, currentContent: 'seed', hasUnsavedChanges: true })
    await flushPromises()
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()
    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    providerInstances[0].triggerStatus('disconnected')

    rewriteRoom(peer, 'body from a desktop client')
    await resyncFromPeer(s, peer)
    vi.advanceTimersByTime(400)
    await flushPromises()

    expect(unref(s.session.isLockedForReload)).toBe(true)
    expect(unref(s.session.error)).toBeInstanceOf(Error)
    expect(s.onConflict).not.toHaveBeenCalled()
    expect(s.onContentChange).not.toHaveBeenCalledWith('body from a desktop client')
  })

  // Nothing of ours was dropped, so following the room loses nothing.
  // Restoring here would throw the peer's edits away instead.
  it('follows the room when a resync did not drop our ops', async () => {
    const { s, peer } = await syncedPeerHoldingOurOps()
    providerInstances[0].triggerStatus('disconnected')

    peer.transact(() => peer.getText(SHARED_TEXT_KEY).insert(0, 'theirs '))
    await resyncFromPeer(s, peer)

    expect(s.onConflict).not.toHaveBeenCalled()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('theirs seed ours')
  })

  // A peer removing text we typed is ordinary collaboration, not a recovery.
  it('leaves the room alone when a peer deletes text we typed mid-session', async () => {
    const { s, peer } = await syncedPeerHoldingOurOps()

    peer.transact(() => peer.getText(SHARED_TEXT_KEY).delete(4, 5))
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))
    await flushPromises()

    expect(s.onConflict).not.toHaveBeenCalled()
    expect(unref(s.session.isConflicted)).toBe(false)
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('seed')
  })

  it('clears the conflict when the session is rebuilt', async () => {
    const s = setupSession({ yjsServerUrl, currentContent: 'x' })
    await flushPromises()
    s.session.markConflicted()
    expect(unref(s.session.isConflicted)).toBe(true)

    s.enabledRef.value = false
    await flushPromises()
    s.enabledRef.value = true
    await flushPromises()

    expect(unref(s.session.isConflicted)).toBe(false)
  })
})

describe('useYjsSession — etag mirror', () => {
  it('writes a new resource etag into _oc_meta.etag', async () => {
    const s = setupSession({ currentContent: 'x', resource: makeResource({ etag: 'a' }) })
    await flushPromises()
    const meta = s.ydoc!.getMap('_oc_meta')

    s.resourceRef.value = makeResource({ etag: 'b' })
    await flushPromises()
    expect(meta.get('etag')).toBe('b')
    expect(meta.get('lastSavedAt')).toBeTypeOf('number')
  })

  // Regression: a new resource OBJECT whose `id` is unchanged must NOT tear
  // down and rebuild the Y.Doc. An earlier implementation used watchEffect,
  // which Vue re-ran on every tracked read — including the `resource` update
  // AppWrapper performs after each save. Every save would have rebuilt the
  // Y.Doc, losing in-flight peer edits. The current implementation gates
  // rebuilds on a `sessionKey` computed, so an identity-preserving resource
  // update is a no-op for the watch.
  it('regression: does not rebuild Y.Doc when the resource changes without identity change', async () => {
    const s = setupSession({ currentContent: 'x', resource: makeResource({ etag: 'a' }) })
    await flushPromises()
    const ydocBefore = s.ydoc
    expect(ydocBefore).toBeTruthy()
    expect(ydocBefore!.isDestroyed).toBe(false)

    s.resourceRef.value = makeResource({ etag: 'b' })
    await flushPromises()
    expect(s.ydoc).toBe(ydocBefore)
    expect(ydocBefore!.isDestroyed).toBe(false)
  })

  it('does nothing when the etag is unchanged', async () => {
    const s = setupSession({ currentContent: 'x', resource: makeResource({ etag: 'a' }) })
    await flushPromises()
    const meta = s.ydoc!.getMap('_oc_meta')
    // The initial etag may have been seeded during hydration.
    const initialMeta = meta.get('etag')

    s.resourceRef.value = makeResource({ etag: 'a' })
    await flushPromises()
    expect(meta.get('etag')).toBe(initialMeta)
  })

  // Regression: the stamp used to encode the doc as it stood when the etag came
  // back, which is a *newer* doc than the one that was written - the caller
  // serializes on a debounce and then spends a network round-trip in the PUT.
  // A peer edit merging into that window was claimed as saved, so the peer
  // dropped its dirty flag, unregistered its unsaved-changes guard and could
  // leave with the edit unwritten.
  it('stamps the state behind the written content, not the doc at save time', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({ currentContent: 'seed', resource: makeResource({ etag: 'a' }) })
    await flushPromises()

    // We type, and the debounce hands the caller the string its PUT will write.
    s.ydoc!.getText(SHARED_TEXT_KEY).insert(4, ' ours')
    vi.advanceTimersByTime(400)
    await flushPromises()

    // A peer edit merges in while that PUT is still in flight.
    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    peer.getText(SHARED_TEXT_KEY).insert(0, 'theirs ')
    const peerClock = Y.decodeStateVector(Y.encodeStateVector(peer)).get(peer.clientID)
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))

    // The PUT returns and the caller mirrors the fresh etag back in.
    s.resourceRef.value = makeResource({ etag: 'b' })
    await flushPromises()

    const stamped = s.ydoc!.getMap('_oc_meta').get('savedStateVector') as Uint8Array
    expect(Y.decodeStateVector(stamped).get(peer.clientID) ?? 0).toBeLessThan(peerClock)
  })

  // A save with no edits behind it still has to stamp something, or peers whose
  // ops arrived before we became ready would never be told they are covered.
  it('falls back to the post-hydration baseline when nothing was reported yet', async () => {
    const s = setupSession({ currentContent: 'seed', resource: makeResource({ etag: 'a' }) })
    await flushPromises()

    s.resourceRef.value = makeResource({ etag: 'b' })
    await flushPromises()

    const stamped = s.ydoc!.getMap('_oc_meta').get('savedStateVector') as Uint8Array
    expect(stamped).toBeInstanceOf(Uint8Array)
    // Our own hydration ops are in it, so it is a real baseline and not empty.
    expect(Y.decodeStateVector(stamped).get(s.ydoc!.clientID) ?? 0).toBeGreaterThan(0)
  })

  // `lastReportedStateVector` alone is not enough: the caller picks the string
  // it writes when the save starts, and a debounced report landing during the
  // PUT would move the vector past it.
  it('pins the state at beginSave against a report landing during the save', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({ currentContent: 'seed', resource: makeResource({ etag: 'a' }) })
    await flushPromises()

    // The caller reads its content and starts the PUT.
    s.session.beginSave()

    // A peer edit merges in and the debounce reports it, all while that PUT is
    // still on the wire.
    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    peer.getText(SHARED_TEXT_KEY).insert(0, 'theirs ')
    const peerClock = Y.decodeStateVector(Y.encodeStateVector(peer)).get(peer.clientID)
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))
    vi.advanceTimersByTime(400)
    await flushPromises()
    expect(s.onContentChange).toHaveBeenCalled()

    // The PUT answers.
    s.resourceRef.value = makeResource({ etag: 'b' })
    await flushPromises()

    const stamped = s.ydoc!.getMap('_oc_meta').get('savedStateVector') as Uint8Array
    expect(Y.decodeStateVector(stamped).get(peer.clientID) ?? 0).toBeLessThan(peerClock)
  })

  it('registers the merged state as what is being written', async () => {
    const s = setupSession({ currentContent: 'seed', resource: makeResource({ etag: 'a' }) })
    await flushPromises()

    s.session.beginSave()

    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    peer.getText(SHARED_TEXT_KEY).insert(0, 'theirs ')
    const peerClock = Y.decodeStateVector(Y.encodeStateVector(peer)).get(peer.clientID)
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))

    // The conflict retry publishes the merged body, so the stamp has to cover
    // the peer this time - otherwise it would stay dirty over content that is
    // demonstrably on disk.
    expect(s.session.serializeMerged()).toBe('theirs seed')

    s.resourceRef.value = makeResource({ etag: 'b' })
    await flushPromises()

    const stamped = s.ydoc!.getMap('_oc_meta').get('savedStateVector') as Uint8Array
    expect(Y.decodeStateVector(stamped).get(peer.clientID)).toBe(peerClock)
  })

  it('has nothing to merge once the session is gone', async () => {
    const s = setupSession({ currentContent: 'seed' })
    await flushPromises()
    s.enabledRef.value = false
    await flushPromises()

    expect(s.session.serializeMerged()).toBeNull()
  })
})

describe('useYjsSession — wasWrittenByRoom', () => {
  const yjsServerUrl = 'wss://example.test/yjs'

  // Adds a second client to awareness, so the room counts as populated.
  function addPeer(index = 0) {
    providerInstances[0].awareness.states.set(9_000 + index, { user: { id: 'peer' } })
  }

  it('confirms an etag the room has already published', async () => {
    const s = setupSession({ yjsServerUrl, currentContent: 'x' })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()
    s.ydoc!.getMap('_oc_meta').set('etag', 'etag-from-a-peer')

    await expect(s.session.wasWrittenByRoom('etag-from-a-peer')).resolves.toBe(true)
  })

  // The case that matters: a desktop client syncs the file while the user has
  // it open. Nobody in the room wrote it, so republishing over it would destroy
  // content this document has never seen. Must not be mistaken for a peer save.
  it('rejects an etag no peer ever published, without waiting', async () => {
    const s = setupSession({ yjsServerUrl, currentContent: 'x' })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()
    addPeer()

    await expect(s.session.wasWrittenByRoom('etag-from-a-desktop-client', 20)).resolves.toBe(false)
  })

  it('waits out the hop for a peer stamping its save a moment later', async () => {
    const s = setupSession({ yjsServerUrl, currentContent: 'x' })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()
    addPeer()

    // The peer's PUT already landed on the server; its `_oc_meta` update is
    // still in flight when our own save conflicts.
    const pending = s.session.wasWrittenByRoom('etag-in-flight', 5_000)
    s.ydoc!.getMap('_oc_meta').set('etag', 'etag-in-flight')

    await expect(pending).resolves.toBe(true)
  })

  it('does not wait when there is nobody left to hear from', async () => {
    const s = setupSession({ yjsServerUrl, currentContent: 'x' })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()

    // Alone in the room: the only client that could move the room's etag is us,
    // so a long timeout must still resolve immediately.
    await expect(s.session.wasWrittenByRoom('etag-nobody-published', 60_000)).resolves.toBe(false)
  })

  it('reports false in local mode, where there is no room to speak for', async () => {
    const s = setupSession({ currentContent: 'x' })
    await flushPromises()

    await expect(s.session.wasWrittenByRoom('any-etag', 20)).resolves.toBe(false)
  })
})

// The initial sync replays the room's whole meta map through the observer with
// the same signature a live peer save has: remote transaction, no string
// origin. Reporting it as a save let the room's own etag flow back into the
// caller's `resource`, so by the time the drift check ran it compared the room
// etag against itself and no late joiner could ever detect a stale room.
describe('useYjsSession — initial sync is not a peer save', () => {
  const yjsServerUrl = 'wss://example.test/yjs'
  const META_KEY = '_oc_meta'

  /**
   * The room's existing state arriving as a genuine remote update, which is
   * what the observer sees on connect. Writing the keys straight onto our own
   * doc would not do: that is a local transaction, and it would hide the very
   * signature this describe block is about.
   */
  function roomStateArrives(ourDoc: Y.Doc, { etag = 'etag-old', content = 'room body' } = {}) {
    const room = new Y.Doc()
    room.transact(() => {
      room.getText(SHARED_TEXT_KEY).insert(0, content)
      const meta = room.getMap(META_KEY)
      meta.set('etag', etag)
      meta.set('savedStateVector', Y.encodeStateVector(room))
      meta.set('lastSavedAt', 1)
    })
    Y.applyUpdate(ourDoc, Y.encodeStateAsUpdate(room))
  }

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  it('does not mirror the room etag back to the caller while syncing', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'our body',
      resource: makeResource({ etag: 'etag-new' })
    })
    await flushPromises()

    roomStateArrives(s.ydoc!)
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(s.onEtagChange).not.toHaveBeenCalled()
  })

  // The caller's `serverContent` describes the file it fetched. Declaring the
  // room's content to be what is on disk flips it dirty before a key is
  // pressed. Room and file agree on the etag here, so nothing but the
  // `lastSavedAt` replay is in play.
  it('does not report the room content as server content while syncing', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'our body',
      resource: makeResource({ etag: 'etag-same' })
    })
    await flushPromises()

    roomStateArrives(s.ydoc!, { etag: 'etag-same' })
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    expect(s.onServerContentChange).not.toHaveBeenCalled()
  })

  // The point of the gate. With the write-back wired up as AppWrapper wires it,
  // the room's etag used to land in `resource.etag` before the drift check ran,
  // so the check compared the room etag against itself and a late joiner could
  // never recover the room.
  it('still detects drift on a late joiner whose caller mirrors etags back', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'our body',
      resource: makeResource({ etag: 'etag-new' }),
      mirrorEtagToResource: true
    })
    await flushPromises()

    roomStateArrives(s.ydoc!)
    providerInstances[0].triggerSynced()
    await flushPromises()

    expect(s.ydoc!.getMap(META_KEY).get('etag')).toBe('etag-new')
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('our body')
  })

  // Recovery rewrites `_oc_meta.etag` itself, after the gate has opened. That
  // is our own write, not a peer telling us the file moved.
  it('does not report its own stale-recovery commit as a peer save', async () => {
    const s = setupSession({
      yjsServerUrl,
      currentContent: 'our body',
      resource: makeResource({ etag: 'etag-new' })
    })
    await flushPromises()

    roomStateArrives(s.ydoc!)
    providerInstances[0].triggerSynced()
    vi.advanceTimersByTime(200)
    await flushPromises()

    // Recovery ran and settled the fresh etag into the room.
    expect(s.ydoc!.getMap(META_KEY).get('etag')).toBe('etag-new')
    expect(s.onEtagChange).not.toHaveBeenCalled()
    expect(s.onServerContentChange).not.toHaveBeenCalled()
  })
})

describe('useYjsSession — peer save fan-out', () => {
  const META_KEY = '_oc_meta'

  /**
   * A real second Y.Doc rather than a local transaction on our own: the whole
   * question here is what the saver had in its state vector, and writing
   * through our own doc would advance our own clock along with it.
   */
  function peerSaves(ourDoc: Y.Doc, etag = 'peer-etag') {
    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(ourDoc))
    peer.transact(() => {
      const meta = peer.getMap(META_KEY)
      meta.set('etag', etag)
      meta.set('savedStateVector', Y.encodeStateVector(peer))
      meta.set('lastSavedAt', 1)
    })
    Y.applyUpdate(ourDoc, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(ourDoc)))
  }

  it('reports server content and etag when the save covers our edits', async () => {
    const s = setupSession({ currentContent: 'seed' })
    await flushPromises()

    peerSaves(s.ydoc!)
    await flushPromises()

    expect(s.onEtagChange).toHaveBeenCalledWith('peer-etag')
    expect(s.onServerContentChange).toHaveBeenCalledWith('seed')
  })

  // Regression: the fan-out used to serialize our own doc and report it as
  // "this is on disk" no matter what the peer actually wrote. An edit that had
  // not reached the peer before its PUT dropped our dirty flag, which also
  // unregisters `beforeunload` and waves the route-leave guard through, so the
  // edit was gone with the tab.
  it('stays dirty when we hold an edit the peer did not have', async () => {
    const s = setupSession({ currentContent: 'seed' })
    await flushPromises()

    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    const svBeforeOurEdit = Y.encodeStateVector(peer)

    // We type after the peer's snapshot but before its PUT lands.
    s.ydoc!.getText(SHARED_TEXT_KEY).insert(4, ' plus mine')

    peer.transact(() => {
      const meta = peer.getMap(META_KEY)
      meta.set('etag', 'peer-etag')
      meta.set('savedStateVector', svBeforeOurEdit)
      meta.set('lastSavedAt', 1)
    })
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))
    await flushPromises()

    // The etag is factual and still worth mirroring - it keeps our next
    // If-Match correct - but our content is not on disk.
    expect(s.onEtagChange).toHaveBeenCalledWith('peer-etag')
    expect(s.onServerContentChange).not.toHaveBeenCalled()
  })

  it('stays dirty when the peer published no state vector', async () => {
    const s = setupSession({ currentContent: 'seed' })
    await flushPromises()

    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    peer.transact(() => {
      const meta = peer.getMap(META_KEY)
      meta.set('etag', 'peer-etag')
      meta.set('lastSavedAt', 1)
    })
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))
    await flushPromises()

    expect(s.onServerContentChange).not.toHaveBeenCalled()
  })
})

describe('useYjsSession — cleanup', () => {
  it('destroys provider, awareness and doc on unmount (remote mode)', async () => {
    const s = setupSession({ yjsServerUrl: 'wss://example.test/yjs' })
    await flushPromises()
    const prov = providerInstances[0]
    const ydoc = s.ydoc
    const awarenessDestroy = vi.spyOn(prov.awareness, 'destroy')
    expect(ydoc!.isDestroyed).toBe(false)

    s.wrapper.unmount()
    expect(prov.destroy).toHaveBeenCalledOnce()
    // The provider owns the awareness in remote mode and takes it down itself.
    // Not asserting a call count: `Y.Doc.destroy()` cascades into the awareness
    // too (y-protocols registers `doc.on('destroy')`), so a count would pin
    // library behaviour rather than ours.
    expect(awarenessDestroy).toHaveBeenCalled()
    expect(ydoc!.isDestroyed).toBe(true)
  })

  it('destroys awareness and doc on unmount (local mode)', async () => {
    const s = setupSession({ currentContent: 'x' })
    await flushPromises()
    const ydoc = s.ydoc
    expect(ydoc!.isDestroyed).toBe(false)

    s.wrapper.unmount()
    expect(ydoc!.isDestroyed).toBe(true)
    expect(providerInstances).toHaveLength(0)
  })
})

// Regression: two editors opening the same file at once (#3141). An awareness
// election let both seed whenever the round-trip outlived its window, and the
// body then showed twice for everyone. The Yjs server now grants seeding to
// exactly one connection per room, so no wait has to be guessed.
describe('useYjsSession — simultaneous hydration', () => {
  const FILE_BODY = 'the file body'
  const URL = 'wss://example.test/yjs'

  async function bothOpenSimultaneously() {
    vi.useFakeTimers()
    relay.enabled = true
    const a = setupSession({ yjsServerUrl: URL, currentContent: FILE_BODY })
    const b = setupSession({ yjsServerUrl: URL, currentContent: FILE_BODY })
    await flushPromises()

    providerInstances[0].triggerSynced()
    providerInstances[1].triggerSynced()

    // Well past both relay hops and the seed answer.
    await vi.advanceTimersByTimeAsync(2_000)
    await flushPromises()

    return { a, b }
  }

  function text(s: ReturnType<typeof setupSession>) {
    return s.ydoc!.getText(SHARED_TEXT_KEY).toString()
  }

  // The mock server's registry knows who was granted, the doc only that someone was.
  function seeder(a: ReturnType<typeof setupSession>, b: ReturnType<typeof setupSession>) {
    const holder = relay.grantHolders.get(grantSlot(providerInstances[0], 'seed'))
    return holder?.socketId === String(a.ydoc!.clientID) ? a : b
  }

  // A doubled body is not only wrong on screen: reported to the caller it is
  // diffed against the file, marks it dirty and is one manual save away from
  // being written to disk. 600ms outlives SERIALIZE_DEBOUNCE_MS, so a report
  // would have time to get out.
  it.each([20, 600])('seeds once with a %ims seed answer', async (docDelayMs) => {
    relay.awarenessDelayMs = 300
    relay.docDelayMs = docDelayMs

    const { a, b } = await bothOpenSimultaneously()

    const doubled = `${FILE_BODY}${FILE_BODY}`
    expect(text(a)).toBe(FILE_BODY)
    expect(text(b)).toBe(FILE_BODY)
    expect(a.onContentChange).not.toHaveBeenCalledWith(doubled)
    expect(b.onContentChange).not.toHaveBeenCalledWith(doubled)
    expect(a.ydoc!.getMap('_oc_meta').get('hydrated')).toBe(true)
    expect(b.ydoc!.getMap('_oc_meta').get('hydrated')).toBe(true)
  })

  it('keeps the client that did not seed editable', async () => {
    relay.awarenessDelayMs = 300
    relay.docDelayMs = 20

    const { a, b } = await bothOpenSimultaneously()
    const other = seeder(a, b) === a ? b : a

    other.ydoc!.getText(SHARED_TEXT_KEY).insert(0, 'edit ')
    await vi.advanceTimersByTimeAsync(1_000)

    expect(text(a)).toBe(`edit ${FILE_BODY}`)
    expect(text(b)).toBe(`edit ${FILE_BODY}`)
    expect(other.onContentChange).toHaveBeenCalledWith(`edit ${FILE_BODY}`)
  })
})

// The grant holder can leave before it seeds. The server then hands the grant
// to someone still in the room, unasked.
describe('useYjsSession — unsolicited seed grant', () => {
  const URL = 'wss://example.test/yjs'

  it('seeds an empty room on a grant that arrives on its own', async () => {
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'the file body' })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'seed')

    providerInstances[0].triggerSynced()
    await flushPromises()
    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('')

    providerInstances[0].triggerStateless('_oc_seed_granted')
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the file body')
    expect(s.ydoc!.getMap('_oc_meta').get('hydrated')).toBe(true)
  })

  // A grant for a room that already has content is normal: the server does not
  // track whether the previous holder seeded, the client checks instead.
  it('ignores a grant once the room has content', async () => {
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'the file body' })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()

    providerInstances[0].triggerStateless('_oc_seed_granted')
    await flushPromises()

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the file body')
    expect(s.onContentChange).not.toHaveBeenCalled()
  })

  // The session is live by then, so without a guard the seed would be reported
  // as an edit and mark an untouched file dirty.
  it('does not report the late seed as content', async () => {
    vi.useFakeTimers()
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'the file body' })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'seed')
    providerInstances[0].triggerSynced()
    await flushPromises()

    providerInstances[0].triggerStateless('_oc_seed_granted')
    await vi.advanceTimersByTimeAsync(1_000)

    expect(s.ydoc!.getText(SHARED_TEXT_KEY).toString()).toBe('the file body')
    expect(s.onContentChange).not.toHaveBeenCalled()
  })

  // Same outcome as a failed initial hydration: the lock closes the socket,
  // so the server passes the grant on instead of leaving it with a client
  // that cannot use it.
  it('locks the session when the late seed throws', async () => {
    silenceConsoleError()
    const throwingAdapter: YjsAdapter = {
      ...testAdapter,
      hydrate() {
        throw new Error('adapter blew up')
      }
    }
    const s = setupSession({
      yjsServerUrl: URL,
      currentContent: 'the file body',
      adapter: throwingAdapter
    })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'seed')
    providerInstances[0].triggerSynced()
    await flushPromises()

    providerInstances[0].triggerStateless('_oc_seed_granted')
    await flushPromises()

    expect(unref(s.session.isLockedForReload)).toBe(true)
    expect(providerInstances[0].disconnect).toHaveBeenCalled()
    expect(s.ydoc!.getMap('_oc_meta').get('hydrated')).toBeUndefined()
  })

  it('ignores a grant on a read-only client', async () => {
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'the file body', isReadOnly: true })
    await flushPromises()
    providerInstances[0].triggerSynced()
    await flushPromises()
    s.ydoc!.getText(SHARED_TEXT_KEY).delete(0, s.ydoc!.getText(SHARED_TEXT_KEY).length)

    providerInstances[0].triggerStateless('_oc_seed_granted')
    await flushPromises()

    expect(s.ydoc!.getMap('_oc_meta').get('hydrated')).toBeUndefined()
  })
})

// An SSE event told the caller that the file changed on disk, it fetched the
// new body, and hands it in. What happens next depends on whether anything in
// the room is unsaved, and on who else is trying to do the same.
// Every writer autosaves on its own interval, so in a room only the writer
// holding the server's autosave grant may, or each interval adds one version
// per writer.
describe('useYjsSession — autosave grant', () => {
  const URL = 'wss://example.test/yjs'
  const AUTOSAVE_REQUEST = '_oc_grant_request:autosave'

  async function connect(s: ReturnType<typeof setupSession>) {
    await flushPromises()
    providerInstances[0].triggerStatus('connected')
    providerInstances[0].triggerSynced()
    await flushPromises()
    return s
  }

  it('may always autosave in local mode', async () => {
    const s = setupSession({ currentContent: 'the file body' })
    await flushPromises()

    expect(unref(s.session.mayAutosave)).toBe(true)
  })

  it('may autosave once the server grants it', async () => {
    const s = await connect(setupSession({ yjsServerUrl: URL, currentContent: 'the file body' }))

    expect(providerInstances[0].sendStateless).toHaveBeenCalledWith(AUTOSAVE_REQUEST)
    expect(unref(s.session.mayAutosave)).toBe(true)
  })

  it('may not autosave while another writer holds the grant', async () => {
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'the file body' })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'autosave')
    await connect(s)

    expect(unref(s.session.mayAutosave)).toBe(false)
  })

  it('may autosave once the grant is passed on to it', async () => {
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'the file body' })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'autosave')
    await connect(s)

    providerInstances[0].triggerStateless('_oc_grant_granted:autosave')

    expect(unref(s.session.mayAutosave)).toBe(true)
  })

  it('never asks for the grant on a read-only client', async () => {
    const s = await connect(
      setupSession({ yjsServerUrl: URL, currentContent: 'the file body', isReadOnly: true })
    )

    expect(providerInstances[0].sendStateless).not.toHaveBeenCalledWith(AUTOSAVE_REQUEST)
    expect(unref(s.session.mayAutosave)).toBe(false)
  })

  // The server passes the grant of a closed socket on, so the reconnected
  // client may only autosave once it is granted again.
  it('may not autosave while reconnecting and asks again once synced', async () => {
    const s = await connect(setupSession({ yjsServerUrl: URL, currentContent: 'the file body' }))

    providerInstances[0].triggerStatus('disconnected')
    expect(unref(s.session.mayAutosave)).toBe(false)

    await connect(s)
    expect(
      providerInstances[0].sendStateless.mock.calls.filter(([p]) => p === AUTOSAVE_REQUEST)
    ).toHaveLength(2)
    expect(unref(s.session.mayAutosave)).toBe(true)
  })

  // A long drop, e.g. the Yjs server is down, would otherwise leave every
  // writer's edits unsaved.
  it('may autosave once the room has been out of reach for 30 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'the file body' })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'autosave')
    await connect(s)

    providerInstances[0].triggerStatus('disconnected')
    vi.advanceTimersByTime(29_000)
    expect(unref(s.session.mayAutosave)).toBe(false)

    vi.advanceTimersByTime(1_000)
    expect(unref(s.session.mayAutosave)).toBe(true)

    // Back in the room, the grant decides again.
    await connect(s)
    expect(unref(s.session.mayAutosave)).toBe(false)
  })

  it('does not count a short drop towards the 30 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'the file body' })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'autosave')
    await connect(s)

    providerInstances[0].triggerStatus('disconnected')
    vi.advanceTimersByTime(20_000)
    await connect(s)
    providerInstances[0].triggerStatus('disconnected')
    vi.advanceTimersByTime(20_000)

    expect(unref(s.session.mayAutosave)).toBe(false)
  })

  it('asks for the grant again when it turns writable', async () => {
    const s = await connect(
      setupSession({ yjsServerUrl: URL, currentContent: 'the file body', isReadOnly: true })
    )

    s.isReadOnlyRef.value = false
    await flushPromises()

    expect(providerInstances[0].sendStateless).toHaveBeenCalledWith(AUTOSAVE_REQUEST)
    expect(unref(s.session.mayAutosave)).toBe(true)
  })

  it('hands the grant on when it turns read-only', async () => {
    const s = await connect(setupSession({ yjsServerUrl: URL, currentContent: 'the file body' }))

    s.isReadOnlyRef.value = true
    await flushPromises()

    expect(providerInstances[0].sendStateless).toHaveBeenCalledWith('_oc_grant_release:autosave')
    expect(unref(s.session.mayAutosave)).toBe(false)
  })

  // Nobody else saves the edits of a client that left the room.
  it('may autosave once it left the room for good', async () => {
    silenceConsoleError()
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'the file body' })
    await flushPromises()
    grantElsewhere(providerInstances[0], 'autosave')
    await connect(s)

    providerInstances[0].triggerAuthFailed('access-denied')
    await flushPromises()

    expect(unref(s.session.mayAutosave)).toBe(true)
  })

  it('may autosave on a server from before the autosave grant', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    relay.seedGrantOnly = true
    const s = await connect(setupSession({ yjsServerUrl: URL, currentContent: 'the file body' }))
    expect(unref(s.session.mayAutosave)).toBe(false)

    vi.advanceTimersByTime(5_000)

    expect(unref(s.session.mayAutosave)).toBe(true)
  })
})

describe('useYjsSession — external updates', () => {
  const URL = 'wss://example.test/yjs'
  const META_KEY = '_oc_meta'
  const EXTERNAL = { content: 'external body', etag: 'etag-external' }

  function text(s: ReturnType<typeof setupSession>) {
    return s.ydoc!.getText(SHARED_TEXT_KEY).toString()
  }

  async function remoteSession(options: Parameters<typeof setupSession>[0] = {}) {
    const s = setupSession({ yjsServerUrl: URL, currentContent: 'seed', ...options })
    await flushPromises()
    providerInstances.at(-1)!.triggerSynced()
    await flushPromises()
    return s
  }

  /** Runs `applyExternalUpdate` through the grant round trip. */
  async function apply(s: ReturnType<typeof setupSession>, update = EXTERNAL) {
    const result = s.session.applyExternalUpdate(update)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    return result
  }

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  it('rewrites a clean doc in local mode and reports the result to the caller', async () => {
    const s = setupSession({ currentContent: 'seed' })
    await flushPromises()

    const result = await apply(s)

    expect(result).toBe('recovered')
    expect(text(s)).toBe('external body')
    expect(s.onContentChange).toHaveBeenCalledWith('external body')
    expect(s.onServerContentChange).toHaveBeenCalledWith('external body')
    expect(s.onEtagChange).toHaveBeenCalledWith('etag-external')
    expect(s.onExternalUpdate).toHaveBeenCalledTimes(1)
    expect(s.onConflict).not.toHaveBeenCalled()
    const meta = s.ydoc!.getMap(META_KEY)
    expect(meta.get('etag')).toBe('etag-external')
    expect(meta.get('isStale')).toBeUndefined()
  })

  // The rewrite suppresses the content reporter, so without an explicit
  // report the caller would still hold the old body and read the recovered
  // doc as unsaved work. The serialized form is reported, not the raw body:
  // the next debounced report yields the same string, so nothing flips dirty.
  it('reports the serialized form of the recovered body', async () => {
    const s = setupSession({ currentContent: 'seed', adapter: normalizingAdapter })
    await flushPromises()

    await apply(s)

    expect(s.onContentChange).toHaveBeenLastCalledWith('external body\n')
    expect(s.onServerContentChange).toHaveBeenLastCalledWith('external body\n')
  })

  it('recovers a clean remote room and stamps the given etag, not the resource etag', async () => {
    const s = await remoteSession({ mirrorEtagToResource: true })
    const meta = s.ydoc!.getMap(META_KEY)
    let saveStamps = 0
    meta.observe((event) => {
      if (event.keysChanged.has('lastSavedAt')) saveStamps++
    })

    const result = await apply(s)

    expect(result).toBe('recovered')
    expect(text(s)).toBe('external body')
    expect(meta.get('etag')).toBe('etag-external')
    // The recovery commit is the only save stamp. The caller mirrors the
    // reported etag back into `resource.etag`, and that must not stamp a
    // second, fake local save on top.
    expect(saveStamps).toBe(1)
    expect(unref(s.session.status)).not.toBe('disconnected')
  })

  it('flags the room and conflicts when this client holds unsaved work', async () => {
    const s = await remoteSession({ hasUnsavedChanges: true })

    const result = await apply(s)

    expect(result).toBe('conflicted')
    const meta = s.ydoc!.getMap(META_KEY)
    expect(meta.get('isStale')).toBe(true)
    expect(meta.get('nativeEtag')).toBe('etag-external')
    expect(meta.get('recoveryEpoch')).toBe(1)
    // No recovery: this client has nothing safe to re-seed with.
    expect(providerInstances[0].sendStateless).not.toHaveBeenCalledWith(
      '_oc_grant_request:recover:etag-external'
    )
    expect(unref(s.session.isConflicted)).toBe(true)
    expect(providerInstances[0].disconnect).toHaveBeenCalled()
    expect(providerInstances[0].detach).toHaveBeenCalled()
    expect(text(s)).toBe('seed')
    expect(s.onConflict).toHaveBeenCalledTimes(1)
    expect(s.onExternalUpdate).not.toHaveBeenCalled()
  })

  it('conflicts without touching the doc in local mode when work is unsaved', async () => {
    const s = setupSession({ currentContent: 'seed', hasUnsavedChanges: true })
    await flushPromises()

    const result = await apply(s)

    expect(result).toBe('conflicted')
    expect(s.onConflict).toHaveBeenCalledTimes(1)
    expect(unref(s.session.isConflicted)).toBe(true)
    expect(unref(s.session.status)).toBe('local')
    expect(text(s)).toBe('seed')
    expect(s.ydoc!.getMap(META_KEY).get('isStale')).toBeUndefined()
  })

  // The caller's dirty state lags the doc by the serialize debounce. A
  // keystroke from inside that window is unsaved work all the same.
  it('flushes the pending content report before deciding', async () => {
    const s = setupSession({ currentContent: 'seed' })
    await flushPromises()
    s.onContentChange.mockImplementation(() => {
      s.hasUnsavedChangesRef.value = true
    })

    s.ydoc!.getText(SHARED_TEXT_KEY).insert(0, 'typed ')
    // Well inside SERIALIZE_DEBOUNCE_MS.
    await vi.advanceTimersByTimeAsync(50)
    const result = await apply(s)

    expect(result).toBe('conflicted')
    expect(text(s)).toBe('typed seed')
  })

  it('skips when the room already carries the etag', async () => {
    const s = await remoteSession()
    s.ydoc!.getMap(META_KEY).set('etag', 'etag-external')

    expect(await apply(s)).toBe('skipped')
    expect(text(s)).toBe('seed')
  })

  it('skips when another client holds the recovery grant', async () => {
    const s = await remoteSession()
    grantElsewhere(providerInstances[0], 'recover:etag-external')

    const result = await apply(s)

    expect(result).toBe('skipped')
    expect(text(s)).toBe('seed')
    expect(s.ydoc!.getMap(META_KEY).get('isStale')).toBeUndefined()
  })

  it('recovers through the election when the server never answers', async () => {
    relay.seedGrantOnly = true
    const s = await remoteSession()

    const result = s.session.applyExternalUpdate(EXTERNAL)
    await vi.advanceTimersByTimeAsync(5_200)

    expect(await result).toBe('recovered')
    expect(text(s)).toBe('external body')
  })

  it('recovers a room that is still flagged for an older write', async () => {
    const s = await remoteSession()
    const meta = s.ydoc!.getMap(META_KEY)
    const peer = new Y.Doc()
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(s.ydoc!))
    peer.transact(() => {
      const peerMeta = peer.getMap(META_KEY)
      peerMeta.set('nativeEtag', 'etag-older')
      peerMeta.set('recoveryEpoch', 1)
      peerMeta.set('isStale', true)
    })
    Y.applyUpdate(s.ydoc!, Y.encodeStateAsUpdate(peer, Y.encodeStateVector(s.ydoc!)))

    const result = await apply(s)

    expect(result).toBe('recovered')
    expect(text(s)).toBe('external body')
    expect(meta.get('isStale')).toBeUndefined()
    expect(meta.get('etag')).toBe('etag-external')
  })

  // No answer can arrive once the provider is stopped, so the wait must not hang.
  it('gives up a recovery still waiting for the grant when the session leaves the room', async () => {
    const s = await remoteSession()
    relay.docDelayMs = 100

    const result = s.session.applyExternalUpdate(EXTERNAL)
    await flushPromises()
    s.session.markConflicted()
    await vi.advanceTimersByTimeAsync(500)

    expect(await result).toBe('conflicted')
    expect(text(s)).toBe('seed')
  })

  it('conflicts instead of rewriting over an edit typed while waiting for the grant', async () => {
    const s = await remoteSession()
    relay.docDelayMs = 100
    s.onContentChange.mockImplementation(() => {
      s.hasUnsavedChangesRef.value = true
    })

    const result = s.session.applyExternalUpdate(EXTERNAL)
    await flushPromises()
    s.ydoc!.getText(SHARED_TEXT_KEY).insert(0, 'typed ')
    await vi.advanceTimersByTimeAsync(500)

    expect(await result).toBe('conflicted')
    expect(text(s)).toBe('typed seed')
    expect(unref(s.session.isConflicted)).toBe(true)
    expect(s.ydoc!.getMap(META_KEY).get('isStale')).toBe(true)
  })

  it('skips for a read-only, conflicted or locked session', async () => {
    const s = await remoteSession({ isReadOnly: true })

    expect(await apply(s)).toBe('skipped')
    expect(text(s)).toBe('seed')
  })

  describe('with peers', () => {
    async function twoPeers({ bDirty = false, relayMs = 10 } = {}) {
      relay.enabled = true
      relay.docDelayMs = relayMs
      relay.awarenessDelayMs = relayMs
      const a = setupSession({ yjsServerUrl: URL, currentContent: 'seed' })
      const b = setupSession({
        yjsServerUrl: URL,
        currentContent: 'seed',
        hasUnsavedChanges: bDirty
      })
      await flushPromises()
      providerInstances[0].triggerSynced()
      providerInstances[1].triggerSynced()
      await vi.advanceTimersByTimeAsync(4 * relayMs + 1_000)
      await flushPromises()
      expect(text(a)).toBe('seed')
      expect(text(b)).toBe('seed')
      a.onContentChange.mockClear()
      b.onContentChange.mockClear()
      return { a, b }
    }

    // #3429: a relay slower than the old 150 ms election wait let both rewrite,
    // and the room held the body twice.
    it.each([10, 500])(
      'lets exactly one of two clean peers rewrite with a %ims relay',
      async (relayMs) => {
        const { a, b } = await twoPeers({ relayMs })

        const results = Promise.all([
          a.session.applyExternalUpdate(EXTERNAL),
          b.session.applyExternalUpdate(EXTERNAL)
        ])
        await vi.advanceTimersByTimeAsync(4 * relayMs + 1_000)
        await flushPromises()

        expect((await results).sort()).toEqual(['recovered', 'skipped'])
        expect(text(a)).toBe('external body')
        expect(text(b)).toBe('external body')
        for (const s of [a, b]) {
          expect(s.onEtagChange).toHaveBeenCalledWith('etag-external')
          expect(s.onServerContentChange).toHaveBeenCalledWith('external body')
          expect(s.onConflict).not.toHaveBeenCalled()
          expect(s.onExternalUpdate).toHaveBeenCalledTimes(1)
          // The client that was refused wrote nothing, so no flag outlives the rewrite.
          expect(s.ydoc!.getMap(META_KEY).get('isStale')).toBeUndefined()
        }
      }
    )

    it('lets exactly one of two clean peers rewrite when the server never answers', async () => {
      const { a, b } = await twoPeers()
      relay.seedGrantOnly = true

      const results = Promise.all([
        a.session.applyExternalUpdate(EXTERNAL),
        b.session.applyExternalUpdate(EXTERNAL)
      ])
      await vi.advanceTimersByTimeAsync(6_000)
      await flushPromises()

      expect((await results).sort()).toEqual(['recovered', 'skipped'])
      expect(text(a)).toBe('external body')
      expect(text(b)).toBe('external body')
    })

    // The toast says the editor shows the new version, so a follower must not
    // hear it on the flag: the rewrite may still fail.
    it('tells a follower about the update only once the rewrite landed', async () => {
      const { a, b } = await twoPeers()
      const callsAtFlag: number[] = []
      const bMeta = b.ydoc!.getMap(META_KEY)
      bMeta.observe((event) => {
        if (event.keysChanged.has('isStale') && bMeta.get('isStale') === true) {
          callsAtFlag.push(b.onExternalUpdate.mock.calls.length)
        }
      })

      const result = a.session.applyExternalUpdate(EXTERNAL)
      await vi.advanceTimersByTimeAsync(1_000)

      expect(await result).toBe('recovered')
      expect(callsAtFlag).toEqual([0])
      expect(text(b)).toBe('external body')
      expect(b.onExternalUpdate).toHaveBeenCalledTimes(1)
    })

    it('conflicts a dirty peer and leaves its doc intact', async () => {
      const { a, b } = await twoPeers({ bDirty: true })

      const result = await apply(a)
      await vi.advanceTimersByTimeAsync(1_000)

      expect(result).toBe('recovered')
      expect(text(a)).toBe('external body')
      expect(unref(b.session.isConflicted)).toBe(true)
      expect(b.onConflict).toHaveBeenCalledTimes(1)
      expect(text(b)).toBe('seed')
    })

    // A dirty detector flags without claiming. A clean peer that holds a
    // fresh body of its own (it got the same event) recovers from that.
    it('lets a clean peer recover after a dirty detector flagged the room', async () => {
      const { a, b } = await twoPeers()
      a.hasUnsavedChangesRef.value = true

      const result = await apply(a)
      await vi.advanceTimersByTimeAsync(1_000)

      expect(result).toBe('conflicted')
      expect(b.onConflict).not.toHaveBeenCalled()
      expect(unref(b.session.isConflicted)).toBe(false)

      const followUp = await apply(b)
      await vi.advanceTimersByTimeAsync(1_000)
      expect(followUp).toBe('recovered')
      expect(text(b)).toBe('external body')
    })

    // The peer's own keystroke sits inside its debounce window when the flag
    // arrives, so `hasUnsavedChanges` still says clean. Flushing first catches it.
    it('conflicts a peer whose unsaved keystroke is still inside the debounce', async () => {
      const { a, b } = await twoPeers()
      b.onContentChange.mockImplementation(() => {
        b.hasUnsavedChangesRef.value = true
      })
      b.ydoc!.getText(SHARED_TEXT_KEY).insert(0, 'typed ')
      // The keystroke reaches A and makes it dirty too. Reset that: this test
      // is about B's own window, A stands in for a clean detector.
      await vi.advanceTimersByTimeAsync(20)
      a.hasUnsavedChangesRef.value = false

      const result = await apply(a)
      await vi.advanceTimersByTimeAsync(1_000)

      expect(result).toBe('recovered')
      expect(unref(b.session.isConflicted)).toBe(true)
      expect(text(b)).toBe('typed seed')
    })

    // Flag and rewrite land in one tick, so the flag's flush must settle before
    // the rewrite is applied.
    it('conflicts a peer whose keystroke is in the debounce when flag and rewrite arrive together', async () => {
      const { a, b } = await twoPeers()
      b.onContentChange.mockImplementation(() => {
        b.hasUnsavedChangesRef.value = true
      })
      relay.enabled = false
      const fromA: Uint8Array[] = []
      a.ydoc!.on('update', (update: Uint8Array) => fromA.push(update))

      expect(await apply(a)).toBe('recovered')
      b.ydoc!.getText(SHARED_TEXT_KEY).insert(0, 'typed ')
      const bProvider = providerInstances[1]
      for (const update of fromA) {
        if (bProvider.stopped) break
        Y.applyUpdate(b.ydoc!, update, bProvider)
      }

      expect(unref(b.session.isConflicted)).toBe(true)
      expect(text(b)).toBe('typed seed')
    })

    it('adopts an etag without turning it into a save for peers', async () => {
      const { a, b } = await twoPeers()

      a.session.adoptEtag('etag-renamed')
      await vi.advanceTimersByTimeAsync(100)

      expect(a.onEtagChange).toHaveBeenCalledWith('etag-renamed')
      expect(b.onEtagChange).toHaveBeenCalledWith('etag-renamed')
      expect(a.ydoc!.getMap(META_KEY).get('lastSavedAt')).toBeUndefined()
      expect(b.onServerContentChange).not.toHaveBeenCalled()
    })

    // The recovered doc is what is on disk, so the recovering peer's next
    // save must cover the followers: its state vector was taken after the rewrite.
    it('stamps a save after recovery with a vector that covers a follower', async () => {
      const { a, b } = await twoPeers()
      const results = Promise.all([
        a.session.applyExternalUpdate(EXTERNAL),
        b.session.applyExternalUpdate(EXTERNAL)
      ])
      await vi.advanceTimersByTimeAsync(1_000)
      await results
      b.onServerContentChange.mockClear()

      a.resourceRef.value = { ...unref(a.resourceRef), etag: 'etag-saved' } as Resource
      await vi.advanceTimersByTimeAsync(100)

      expect(b.onEtagChange).toHaveBeenCalledWith('etag-saved')
      expect(b.onServerContentChange).toHaveBeenCalledWith('external body')
    })
  })

  describe('isRoomWrite', () => {
    it('is true for the etag the room stamped', async () => {
      const s = await remoteSession()
      s.ydoc!.getMap(META_KEY).set('etag', 'etag-room')

      expect(s.session.isRoomWrite('etag-room')).toBe(true)
      expect(s.session.isRoomWrite('etag-other')).toBe(false)
    })

    it('is false in local mode', async () => {
      const s = setupSession({ currentContent: 'seed' })
      await flushPromises()
      s.ydoc!.getMap(META_KEY).set('etag', 'etag-room')

      expect(s.session.isRoomWrite('etag-room')).toBe(false)
    })
  })
})
