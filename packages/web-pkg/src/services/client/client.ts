import { HttpClient } from '../../http'
import { encodeBase64, graph, ocs, ox, webdav } from '@opencloud-eu/web-client'
import { Graph } from '@opencloud-eu/web-client/graph'
import { OCS } from '@opencloud-eu/web-client/ocs'
import { OX } from '@opencloud-eu/web-client/ox'
import { AuthParameters } from './auth'
import axios, { InternalAxiosRequestConfig } from 'axios'
import { WebDAV } from '@opencloud-eu/web-client/webdav'
import { Language } from 'vue3-gettext'
import { FetchEventSourceInit } from '@microsoft/fetch-event-source'
import { sse } from '@opencloud-eu/web-client/sse'
import { AuthStore, ConfigStore } from '../../composables'
import { createGraphWebDav } from './graphWebDav'
import { createVaultWebDav } from './vaultWebDav'

const createFetchOptions = (
  authParams: AuthParameters,
  language: string,
  withCredentials: boolean
): FetchEventSourceInit => {
  return {
    headers: {
      ...(authParams.accessToken && { Authorization: `Bearer ${authParams.accessToken}` }),
      'Accept-Language': language,
      'X-Request-ID': crypto.randomUUID(),
      'X-Requested-With': 'XMLHttpRequest'
    },
    ...(withCredentials && { credentials: 'include' })
  }
}

export interface ClientServiceOptions {
  configStore: ConfigStore
  language: Language
  authStore: AuthStore
}

export class ClientService {
  private configStore: ConfigStore
  private language: Language
  private authStore: AuthStore

  private httpAuthenticatedClient: HttpClient
  private httpUnAuthenticatedClient: HttpClient

  private graphClient: Graph
  private ocsClient: OCS
  private oxClient: OX
  private webDavClient: WebDAV

  public initiatorId: string = crypto.randomUUID()

  private staticHeaders: Record<string, string> = {
    'Initiator-ID': this.initiatorId,
    'X-Requested-With': 'XMLHttpRequest'
  }

  constructor(options: ClientServiceOptions) {
    this.configStore = options.configStore
    this.language = options.language
    this.authStore = options.authStore

    this.initGraphClient()
    this.initOcsClient()
    this.initOxClient()
    this.initWebDavClient()

    this.httpAuthenticatedClient = new HttpClient(
      { baseURL: this.configStore.serverUrl, headers: this.staticHeaders },
      (config) => {
        Object.assign(config.headers, this.getDynamicHeaders())
        return this.applyGuestCredentials(config)
      }
    )
    this.httpUnAuthenticatedClient = new HttpClient(
      { baseURL: this.configStore.serverUrl, headers: this.staticHeaders },
      (config) => {
        Object.assign(config.headers, this.getDynamicHeaders({ useAuth: false }))
        return config
      }
    )
  }

  public get httpAuthenticated() {
    return this.httpAuthenticatedClient
  }

  public get httpUnAuthenticated() {
    return this.httpUnAuthenticatedClient
  }

  public get graphAuthenticated() {
    return this.graphClient
  }

  public get sseAuthenticated(): EventSource {
    return sse(
      this.configStore.serverUrl,
      createFetchOptions(
        { accessToken: this.authStore.accessToken },
        this.currentLanguage,
        this.authStore.guestContextReady
      )
    )
  }

  public get ocs() {
    return this.ocsClient
  }

  public get ox() {
    return this.oxClient
  }

  public get webdav() {
    return this.webDavClient
  }

  get currentLanguage() {
    return this.language.current
  }

  public getRequestHeaders = ({ useAuth = true }: { useAuth?: boolean } = {}) => {
    return {
      ...this.staticHeaders,
      ...this.getDynamicHeaders({ useAuth })
    }
  }

  private initGraphClient() {
    const axiosClient = axios.create({ headers: this.staticHeaders })
    axiosClient.interceptors.request.use((config) => {
      Object.assign(config.headers, this.getDynamicHeaders(), this.getPublicLinkHeaders())
      return this.applyGuestCredentials(config)
    })
    this.graphClient = graph(this.configStore.serverUrl, axiosClient)
  }

  private initOcsClient() {
    const axiosClient = axios.create({ headers: this.staticHeaders })
    axiosClient.interceptors.request.use((config) => {
      Object.assign(config.headers, this.getDynamicHeaders())
      return this.applyGuestCredentials(config)
    })
    this.ocsClient = ocs(this.configStore.serverUrl, axiosClient)
  }

  private initOxClient() {
    const axiosClient = axios.create({ headers: this.staticHeaders })
    axiosClient.interceptors.request.use((config) => {
      Object.assign(config.headers, this.getDynamicHeaders())
      return config
    })
    this.oxClient = ox(axiosClient, () => this.configStore.options.oxAppSuite?.apiUrl)
  }

  private initWebDavClient() {
    const client = webdav(
      this.configStore.serverUrl,
      () => ({
        ...this.staticHeaders,
        ...this.getDynamicHeaders(),
        ...this.getPublicLinkHeaders()
      }),
      () => this.authStore.guestContextReady
    )
    // Two wrappers, outside in: vault translation hands clear-text paths in and
    // clear-text names out, below it the graph layer answers what graph can
    // answer. The vault layer stays outermost so the graph requests carry the
    // encrypted names the server stores.
    this.webDavClient = createVaultWebDav(createGraphWebDav(client, () => this.graphClient))
  }

  private applyGuestCredentials<T extends InternalAxiosRequestConfig>(config: T): T {
    if (this.authStore.guestContextReady) {
      config.withCredentials = true
    }
    return config
  }

  /**
   * Dynamic headers that should be provided via callback or interceptor because they may
   * change during the lifetime of the application (e.g. token renewal).
   */
  // A public link session has no access token: the link token identifies it and
  // a link password rides along as basic auth. Graph needs them just like webdav
  // does, public links are listed through graph as well.
  private getPublicLinkHeaders(): Record<string, string> {
    const headers: Record<string, string> = {}

    if (this.authStore.publicLinkToken) {
      headers['public-token'] = this.authStore.publicLinkToken
    }

    if (this.authStore.publicLinkPassword) {
      headers['Authorization'] =
        'Basic ' + encodeBase64(['public', this.authStore.publicLinkPassword].join(':'))
    }

    return headers
  }

  private getDynamicHeaders({ useAuth = true }: { useAuth?: boolean } = {}): Record<
    string,
    string
  > {
    return {
      'Accept-Language': this.currentLanguage,
      'X-Request-ID': crypto.randomUUID(),
      ...(useAuth &&
        this.authStore.accessToken && { Authorization: 'Bearer ' + this.authStore.accessToken })
    }
  }
}
