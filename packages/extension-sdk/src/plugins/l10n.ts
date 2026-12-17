// Serves the extension's l10n/translations.json split by language, so Web only loads the
// current language. Mirrors the virtual:l10n plugin of Web's built-in apps.
//
//   virtual:l10n         -> { de: () => import('virtual:l10n/de'), ... }
//   virtual:l10n/<lang>  -> the messages of one language
//
// English has no chunk because gettext falls back to the msgid.

import type { Plugin } from 'vite'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

export const l10nPath = join('l10n', 'translations.json')

const prefix = 'virtual:l10n'

function readTranslations(): Record<string, object> {
  if (!existsSync(l10nPath)) {
    return {}
  }
  return JSON.parse(readFileSync(l10nPath, 'utf-8'))
}

function languagesOf(translations: Record<string, object>) {
  return Object.keys(translations).filter(
    (lang) => lang !== 'en' && Object.keys(translations[lang]).length
  )
}

export function l10nPlugin(): Plugin {
  return {
    name: 'l10n',
    resolveId(id) {
      if (id === prefix || id.startsWith(`${prefix}/`)) {
        return `\0${id}`
      }
    },
    load(id) {
      if (id !== `\0${prefix}` && !id.startsWith(`\0${prefix}/`)) {
        return
      }

      if (existsSync(l10nPath)) {
        this.addWatchFile(l10nPath)
      }

      const lang = id.slice(prefix.length + 2)
      if (lang) {
        return `export default ${JSON.stringify(readTranslations()[lang] || {})}`
      }

      const loaders = languagesOf(readTranslations()).map(
        (lang) =>
          `${JSON.stringify(lang)}: () => import(${JSON.stringify(`${prefix}/${lang}`)}).then((m) => m.default)`
      )
      return `export default {\n${loaders.join(',\n')}\n}`
    }
  }
}
