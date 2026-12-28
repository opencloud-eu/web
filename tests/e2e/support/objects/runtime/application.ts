import { Locator, Page, expect } from '@playwright/test'
import util from 'util'
import { appConfig } from '../../../playwright.config'

const appSwitcherButton = '#_appSwitcherButton'
const appSelector = `//ul[contains(@class, "applications-list")]//*[@data-test-id="%s"]`
const userMenuButton = '#_userMenuButton'
const adminSettingsMenuItem = '#oc-topbar-admin-settings'
const notificationsBell = `#oc-notifications-bell`
const notificationsDrop = `#oc-notifications-drop`
const notificationsLoading = `#oc-notifications-drop .oc-notifications-loading`
const markNotificationsAsReadButton = `#oc-notifications-drop .oc-notifications-mark-all`
const notificationItemsMessages = `#oc-notifications-drop .oc-notifications-item .oc-notifications-message`
const closeSidebarRootPanelBtn = `#app-sidebar .is-active-root-panel .header__close`
const closeSidebarSubPanelBtn = `#app-sidebar .is-active-sub-panel .header__close`
const notificationAvatarSelector = '#oc-notifications-drop .oc-notifications-item .oc-avatar'
const notificationItemLink = '#oc-notifications-drop .oc-notifications-item a'
const textEditorContent = '.text-editor-provider .ProseMirror'
const crashScreen = '#crash-screen'

export class Application {
  #page: Page

  constructor({ page }: { page: Page }) {
    this.#page = page
  }

  async reloadPage(): Promise<void> {
    await this.#page.reload()
  }

  async failSpacesLoading(): Promise<void> {
    await this.#page.route(
      (url) => url.pathname.endsWith('/me/drives'),
      (route) => route.abort('failed')
    )
  }

  async waitForCrashScreen(): Promise<void> {
    await expect(this.#page.locator(crashScreen)).toBeVisible()
  }

  async open({ name }: { name: string }): Promise<void> {
    if (name === 'admin-settings') {
      await this.#page.locator(userMenuButton).click()
      await this.#page.locator(adminSettingsMenuItem).click()
      return
    }
    await this.#page.locator(appSwitcherButton).click()
    await this.#page.locator(util.format(appSelector, `app.${name}.menuItem`)).click()
  }

  async openAppsMenu(): Promise<void> {
    await this.#page.locator(appSwitcherButton).click()
    await expect(this.#page.locator('#app-switcher-dropdown')).toBeVisible()
  }

  async #openNotificationsDrop(): Promise<void> {
    const bell = this.#page.locator(notificationsBell)
    await bell.waitFor()
    if ((await bell.getAttribute('aria-expanded')) !== 'true') {
      await bell.click()
    }
    await this.#page.locator(notificationsDrop).waitFor()
    await this.#page.locator(notificationsLoading).waitFor({ state: 'detached' })
  }

  async getNotificationMessages(): Promise<string[]> {
    // reload will fetch notifications immediately
    // wait for the notifications to load
    await Promise.all([
      this.#page.waitForResponse(
        (resp) =>
          resp.url().endsWith('notifications') &&
          resp.status() === 200 &&
          resp.request().method() === 'GET'
      ),
      this.#page.reload()
    ])

    await this.#openNotificationsDrop()
    const result = this.#page.locator(notificationItemsMessages)
    const messages = []
    const count = await result.count()
    for (let i = 0; i < count; i++) {
      messages.push(await result.nth(i).innerText())
    }
    return messages
  }

  async markNotificationsAsRead(): Promise<void> {
    await this.#openNotificationsDrop()
    await this.#page.locator(markNotificationsAsReadButton).click()
    await this.#page.locator(notificationsLoading).waitFor({ state: 'detached' })
  }

  async openUrl(url: string): Promise<void> {
    await this.#page.goto(url)
  }

  async closeSidebar(): Promise<void> {
    await this.#page
      .locator(closeSidebarSubPanelBtn)
      .or(this.#page.locator(closeSidebarRootPanelBtn))
      .first()
      .click()
  }

  async waitForTokenRenewalViaRefreshToken(): Promise<void> {
    await Promise.all([
      this.#page.waitForResponse(
        (resp) =>
          resp.url().includes('/token') &&
          resp.status() === 200 &&
          resp.request().method() === 'POST' &&
          resp.request().postDataJSON().grant_type === 'refresh_token' &&
          Object.hasOwn(resp.request().postDataJSON(), 'refresh_token') &&
          resp.request().postDataJSON().refresh_token &&
          Object.hasOwn(resp.request().postDataJSON(), 'scope') &&
          resp.request().postDataJSON().scope.includes('offline_access'),
        { timeout: appConfig.tokenTimeout * 1000 }
      )
    ])
  }

  async waitForTokenRenewalViaIframe(): Promise<void> {
    const waitForIframe = this.#page.evaluateHandle(() => {
      let iframe: Node | null = null
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === 'childList') {
            mutation.addedNodes.forEach((node) => {
              if (node.nodeName === 'IFRAME') {
                iframe = node
              }
            })
          }
        })
      })
      observer.observe(document.body, { childList: true, subtree: true })
      return new Promise((resolve) => {
        const interval = setInterval(() => {
          if (iframe) {
            observer.disconnect()
            clearInterval(interval)
            resolve(iframe)
          }
        }, 1000)
      })
    })

    await Promise.all([
      this.#page.waitForResponse(
        (resp) =>
          resp.url().includes('/oidc-silent-redirect.html') &&
          resp.status() === 200 &&
          resp.request().method() === 'GET',
        { timeout: appConfig.tokenTimeout * 1000 }
      ),
      this.#page.waitForResponse(
        (resp) =>
          resp.url().endsWith('/token') &&
          resp.status() === 200 &&
          resp.request().method() === 'POST' &&
          resp.request().postDataJSON().grant_type === 'authorization_code' &&
          Object.hasOwn(resp.request().postDataJSON(), 'code') &&
          resp.request().postDataJSON().code,
        { timeout: appConfig.tokenTimeout * 1000 }
      ),
      waitForIframe
    ])
  }

  async openFileFromNotification(): Promise<void> {
    await this.#openNotificationsDrop()
    const notificationLink = this.#page.locator(notificationItemLink).first()
    await notificationLink.click()
    await this.#page.locator(textEditorContent).waitFor()
  }

  async getSharerAvatarFromNotification(): Promise<Locator> {
    await Promise.all([
      this.#page.waitForResponse(
        (resp) =>
          resp.url().endsWith('notifications') &&
          resp.status() === 200 &&
          resp.request().method() === 'GET'
      ),
      this.#page.reload()
    ])

    await this.#openNotificationsDrop()
    return this.#page.locator(notificationAvatarSelector).locator('img')
  }
}
