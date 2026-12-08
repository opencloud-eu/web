import { Page, expect } from '@playwright/test'
import util from 'util'
import { sidebar } from '../utils'
import { getActualExpiryDate } from '../../../utils/datePicker'
import { clickResource } from '../resource/actions'
import { checkA11yOrLocalization } from '../../../utils/accessibility'
import { state } from '../../../../environment/shared'

export interface createLinkArgs {
  page: Page
  role?: string
  resource?: string
  name?: string
  space?: boolean
  password?: string
  a11yEnabled?: boolean
  expirationDate?: string
}

export interface copyLinkArgs {
  page: Page
  resource: string
  name?: string
  via?: string
}

export type changeNameArgs = {
  page: Page
  resource?: string
  newName: string
  space?: boolean
}

export type addExpirationArgs = {
  page: Page
  resource: string
  linkName: string
  expireDate: string
}

export type addPasswordArgs = {
  page: Page
  resource: string
  linkName: string
  newPassword: string
}

export type changeRoleArgs = {
  page: Page
  resource?: string
  linkName: string
  role: string
  space?: boolean
  requirePassword?: boolean
}

export type deleteLinkArgs = {
  page: Page
  resourceName: string
  name: string
}

export type publicLinkAndItsEditButtonVisibilityArgs = {
  page: Page
  linkName: string
  resource?: string
  space?: boolean
}
const publicLinkRoleToggle = `//button[contains(@class, "link-role-dropdown-toggle")]`
const publicLinkSetRoleButton = `//span[contains(@class,"role-dropdown-list-option-label") and text()='%s']`
const linkExpiryDatepicker = '.oc-modal-body .oc-date-picker input'
const linkExpiryDatepickerConfirmButton = '.oc-modal-body-actions-confirm'
const publicLinkEditRoleButton = `//span[contains(@class, "files-links-name") and text()="%s"]//ancestor::li//button[contains(@class, "link-role-dropdown-toggle")]`
const addPublicLinkButton = '#files-file-link-add'
const publicLinkNameList =
  '//div[@id="oc-files-file-link"]//ul//span[contains(@class, "files-links-name")]'
const publicLinkCurrentRole =
  '//button[contains(@class,"link-role-dropdown-toggle")]//span[contains(@class,"link-current-role")]'
const linkUpdateDialog = '//div[contains(@class,"oc-notification-message-title")]'
const editPublicLinkButton =
  '//span[contains(@class, "files-links-name") and text()="%s"]//ancestor::li//button[contains(@class, "edit-drop-trigger")]'
const editPublicLinkRenameButton =
  '//div[contains(@id,"edit-public-link-dropdown")]//button/span[text()="Rename"]'
const editPublicLinkSetExpirationButton =
  '//div[contains(@id,"edit-public-link-dropdown")]//button/span[text()="Set expiration date"]'
const editPublicLinkAddPasswordButton =
  '//div[contains(@id,"edit-public-link-dropdown")]//button/span[text()="Edit password"]'
const editPublicLinkNameInput = '.oc-modal-body input.oc-text-input'
const editPublicLinkPasswordInput = '.oc-modal-body .oc-text-input-password-wrapper input'
const editPublicLinkRenameConfirm = '.oc-modal-body-actions-confirm'
const deleteLinkButton =
  `//span[contains(@class, "files-links-name") and text()="%s"]` +
  `//ancestor::li//button/span[text()="Delete link"]`
const confirmDeleteButton = `//button[contains(@class,"oc-modal-body-actions-confirm") and text()="Delete"]`
const notificationContainer = 'div.oc-notification'
const publicLinkPasswordErrorMessage = `//div[contains(@class, "oc-text-input-message")]/span[contains(@class, "oc-text-input-danger")]`
const cancelButton = '.oc-modal-title-actions-cancel'
const showOrHidePasswordButton = '.oc-text-input-show-password-toggle'
const copyPasswordButton = '.oc-text-input-copy-password-button'
const generatePasswordButton = '.oc-text-input-generate-password-button'
const expectedRegexForGeneratedPassword = /^[A-Za-z0-9\s\S]{12}$/
const advancedModeButton = '.link-modal-advanced-mode-button'
const copyLinkButton =
  '//span[contains(@class, "files-links-name") and text()="%s"]//ancestor::li//button[contains(@class, "oc-files-public-link-copy-url")]'
const linkRoleDropdown = '.oc-drop.link-role-dropdown'
const createLinkModal = '.oc-modal-body'
const removePublicLinkPasswordButton =
  '//div[contains(@id,"edit-public-link-dropdown")]//button/span[text()="Remove password"]'

// the copy buttons write to the clipboard asynchronously after the click
async function expectClipboardToBe(page: Page, expected: string): Promise<void> {
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(expected)
}

const getRecentLinkUrl = async (page: Page, name: string, url: string): Promise<string> => {
  await page.locator(util.format(copyLinkButton, name)).click()
  await expectClipboardToBe(page, url)
  return url
}

const getRecentLinkName = async (page: Page): Promise<string> => {
  return await page.locator(publicLinkNameList).first().textContent()
}

const roleIdMap: Record<string, string> = {
  'Can view': '#files-role-view',
  'Can edit': '#files-role-edit',
  'Secret File Drop': '#files-role-createOnly'
}

export const createLink = async (args: createLinkArgs): Promise<string> => {
  const { space, page, resource, password, role, a11yEnabled, expirationDate } = args
  if (!space) {
    const resourcePaths = resource.split('/')
    const resourceName = resourcePaths.pop()
    if (resourcePaths.length) {
      await clickResource({ page: page, path: resourcePaths.join('/') })
    }
    await sidebar.open({ page: page, resource: resourceName })
    await sidebar.openPanel({ page: page, name: 'sharing' })
  }
  await page.locator(addPublicLinkButton).click()
  await page.locator(advancedModeButton).click()
  if (a11yEnabled) {
    await checkA11yOrLocalization(page, 'create public link modal', createLinkModal)
  }

  if (role) {
    const roleSelector = roleIdMap[role]
    if (!roleSelector) throw new Error(`Unknown role: ${role}`)
    await page.locator(publicLinkRoleToggle).click()

    if (a11yEnabled) {
      await checkA11yOrLocalization(page, 'check link role dropdown', linkRoleDropdown)
    }
    await page.locator(roleSelector).click()
  }

  if (expirationDate) {
    const newExpiryDate = getActualExpiryDate(
      expirationDate.toLowerCase().match(/[dayrmonthwek]+/)[0] as any,
      expirationDate
    )
    await page.locator(linkExpiryDatepicker).fill(newExpiryDate.toISOString().split('T')[0])
  }

  await page.locator(editPublicLinkPasswordInput).fill(password)

  const respPromise = page.waitForResponse(
    (resp) =>
      resp.url().includes('createLink') &&
      resp.status() === 200 &&
      resp.request().method() === 'POST'
  )
  await page.locator(editPublicLinkRenameConfirm).click()
  const response = await respPromise
  const responseBody = await response.json()

  if (expirationDate) {
    expect(responseBody).toHaveProperty('expirationDateTime')
  }
  await clearCurrentPopup(page)

  // workaround for webkit (safari browser). See bug #1169
  if (state.projectName === 'mobile-webkit' || state.projectName === 'webkit') {
    return responseBody.link.webUrl
  } else {
    const name =
      process.env.RUN_LOCALIZATION_TEST_FOR_LANG === 'de' ? 'Unbenannter Link' : 'Unnamed link'
    return await getRecentLinkUrl(page, name, responseBody.link.webUrl)
  }
}

export const changeRole = async (args: changeRoleArgs): Promise<string> => {
  const { page, resource, linkName, role, space, requirePassword = false } = args

  // clear all popups
  await clearAllPopups(page)

  let resourceName = null
  let shareType = 'space-share'
  if (!space) {
    const resourcePaths = resource.split('/')
    resourceName = resourcePaths.pop()
    shareType = 'sharing'
    if (resourcePaths.length) {
      await clickResource({ page: page, path: resourcePaths.join('/') })
    }
  }
  await sidebar.open({ page: page, resource: resourceName })
  await sidebar.openPanel({ page: page, name: shareType })
  await page.locator(util.format(publicLinkEditRoleButton, linkName)).click()

  await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes('permissions') &&
        res.request().method() === 'PATCH' &&
        res.status() === 200
    ),
    (async () => {
      await page.locator(util.format(publicLinkSetRoleButton, role)).click()

      if (requirePassword) {
        await generatePassword(page)
        await setPassword(page)
      }
    })()
  ])

  const message = await page.locator(linkUpdateDialog).textContent()
  expect(message.trim()).toBe('Link was updated successfully')
  return await page.locator(publicLinkCurrentRole).textContent()
}

export const changeName = async (args: changeNameArgs): Promise<string> => {
  const { page, resource, space, newName } = args

  // clear all popups
  await clearAllPopups(page)

  if (!space) {
    const resourcePaths = resource.split('/')
    const resourceName = resourcePaths.pop()
    if (resourcePaths.length) {
      await clickResource({ page: page, path: resourcePaths.join('/') })
    }
    await sidebar.open({ page: page, resource: resourceName })
    await sidebar.openPanel({ page: page, name: 'sharing' })
  }
  await page.locator(util.format(editPublicLinkButton, 'Unnamed link')).click()
  await page.locator(editPublicLinkRenameButton).click()
  await page.locator(editPublicLinkNameInput).fill(newName)
  await page.locator(editPublicLinkRenameConfirm).click()
  const message = await page.locator(linkUpdateDialog).textContent()
  expect(message.trim()).toBe('Link was updated successfully')
  return await getRecentLinkName(page)
}

export const fillPassword = async (args: addPasswordArgs): Promise<void> => {
  const { page, resource, linkName, newPassword } = args

  // clear all popups
  await clearAllPopups(page)

  const resourcePaths = resource.split('/')
  const resourceName = resourcePaths.pop()
  if (resourcePaths.length) {
    await clickResource({ page: page, path: resourcePaths.join('/') })
  }
  await sidebar.open({ page: page, resource: resourceName })
  await sidebar.openPanel({ page: page, name: 'sharing' })
  await page.locator(util.format(editPublicLinkButton, linkName)).click()
  await page.locator(editPublicLinkAddPasswordButton).click()
  await page.locator(editPublicLinkPasswordInput).fill(newPassword)
  await page.locator(editPublicLinkRenameConfirm).click()
}

export const addPassword = async (args: addPasswordArgs): Promise<void> => {
  const { page } = args

  await fillPassword(args)
  const message = await page.locator(linkUpdateDialog).textContent()
  expect(message.trim()).toBe('Link was updated successfully')
}

export const showOrHidePassword = async (args: {
  page: Page
  showOrHide: string
}): Promise<void> => {
  const { page, showOrHide } = args
  await page.locator(showOrHidePasswordButton).click()
  showOrHide === 'reveals'
    ? await expect(page.locator(editPublicLinkPasswordInput)).toHaveAttribute('type', 'text')
    : await expect(page.locator(editPublicLinkPasswordInput)).toHaveAttribute('type', 'password')
}

export const copyEnteredPassword = async (page: Page): Promise<void> => {
  const enteredPassword = await page.locator(editPublicLinkPasswordInput).inputValue()
  await page.locator(copyPasswordButton).click()
  await expectClipboardToBe(page, enteredPassword)
}

export const generatePassword = async (page: Page): Promise<void> => {
  await page.locator(generatePasswordButton).click()
  await expect(page.locator(editPublicLinkPasswordInput)).toHaveValue(
    expectedRegexForGeneratedPassword
  )
}

export const setPassword = async (page: Page): Promise<void> => {
  await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes('permissions') &&
        res.request().method() === 'POST' &&
        res.status() === 200
    ),
    page.locator(editPublicLinkRenameConfirm).click()
  ])
}

export const addExpiration = async (args: addExpirationArgs): Promise<void> => {
  const { page, resource, linkName, expireDate } = args
  const resourcePaths = resource.split('/')
  const resourceName = resourcePaths.pop()
  if (resourcePaths.length) {
    await clickResource({ page: page, path: resourcePaths.join('/') })
  }
  await sidebar.open({ page: page, resource: resourceName })
  await sidebar.openPanel({ page: page, name: 'sharing' })
  await page.locator(util.format(editPublicLinkButton, linkName)).click()
  await page.locator(editPublicLinkSetExpirationButton).click()

  const newExpiryDate = getActualExpiryDate(
    expireDate.toLowerCase().match(/[dayrmonthwek]+/)[0] as any,
    expireDate
  )

  await page.locator(linkExpiryDatepicker).fill(newExpiryDate.toISOString().split('T')[0])
  await page.locator(linkExpiryDatepickerConfirmButton).click()
}

export const deleteLink = async (args: deleteLinkArgs): Promise<void> => {
  const { page, resourceName, name } = args

  // clear all popups
  await clearAllPopups(page)

  await sidebar.open({ page: page, resource: resourceName })
  await sidebar.openPanel({ page: page, name: 'sharing' })
  await page.locator(util.format(editPublicLinkButton, name)).click()
  await page.locator(util.format(deleteLinkButton, name)).click()
  await page.locator(confirmDeleteButton).click()
  const message = await page.locator(linkUpdateDialog).textContent()
  expect(message.trim()).toBe('Link was deleted successfully')
}

export const getLinkEditButtonVisibility = async (
  args: publicLinkAndItsEditButtonVisibilityArgs
): Promise<boolean> => {
  const { page, linkName } = args
  return await page.locator(util.format(editPublicLinkButton, linkName)).isVisible()
}

const clearAllPopups = async (page: Page): Promise<void> => {
  const count = await page.locator(notificationContainer).evaluate((container) => {
    Object.values(container.children).forEach((child) => {
      container.removeChild(child)
    })
    return container.children.length
  })
  if (count) {
    throw new Error(`Failed to clear ${count} notifications`)
  }
  await expect(page.locator(linkUpdateDialog)).not.toBeVisible()
}

const clearCurrentPopup = async (page: Page): Promise<void> => {
  await expect(page.locator(linkUpdateDialog)).toBeVisible()
  await clearAllPopups(page)
}

export const getPublicLinkPasswordErrorMessage = async (page: Page): Promise<string> => {
  return await page.locator(publicLinkPasswordErrorMessage).innerText()
}

export const clickOnCancelButton = async (page: Page): Promise<void> => {
  await page.locator(cancelButton).click()
}

export const copyLinkToClipboard = async (args: copyLinkArgs & { url: string }): Promise<void> => {
  const { page, resource, url } = args
  await sidebar.open({ page: page, resource: resource })
  await sidebar.openPanel({ page: page, name: 'sharing' })

  await page.getByLabel('Copy link to clipboard').click()
  await expectClipboardToBe(page, url)
}

export const deletePassword = async (args: createLinkArgs): Promise<void> => {
  const { page, resource, name } = args

  // clear all popups
  await clearAllPopups(page)

  const resourcePaths = resource.split('/')
  const resourceName = resourcePaths.pop()
  if (resourcePaths.length) {
    await clickResource({ page: page, path: resourcePaths.join('/') })
  }
  await sidebar.open({ page: page, resource: resourceName })
  await sidebar.openPanel({ page: page, name: 'sharing' })
  await page.locator(util.format(editPublicLinkButton, name)).click()

  const passwordIndication = page.locator('.oc-files-file-link-has-password')
  await page.locator(removePublicLinkPasswordButton).click()
  await expect(passwordIndication).not.toBeVisible()
}
