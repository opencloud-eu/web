// Serves the extension's l10n/translations.json split by language, so Web only loads the
// current language. Mirrors the virtual:l10n plugin of Web's built-in apps.
//
//   virtual:l10n         -> { de: () => import('virtual:l10n/de'), ... }
//   virtual:l10n/<lang>  -> the messages of one language
//
// English has no chunk because gettext falls back to the msgid.

import type { Plugin } from 'vite'
import { existsSync, readFileSync } from 'fs'
import { join, resolve } from 'path'

export const l10nPath = join('l10n', 'translations.json')

const prefix = 'virtual:l10n'

function readTranslations(file: string): Record<string, object> {
  if (!existsSync(file)) {
    return {}
  }
  return JSON.parse(readFileSync(file, 'utf-8'))
}

function languagesOf(translations: Record<string, object>) {
  return Object.keys(translations).filter(
    (lang) => lang !== 'en' && Object.keys(translations[lang]).length
  )
}

export function l10nPlugin(): Plugin {
  let translationsFile = resolve(l10nPath)

  return {
    name: 'l10n',
    configResolved(config) {
      translationsFile = resolve(config.root, l10nPath)
    },
    resolveId(id) {
      if (id === prefix || id.startsWith(`${prefix}/`)) {
        return `\0${id}`
      }
    },
    load(id) {
      if (id !== `\0${prefix}` && !id.startsWith(`\0${prefix}/`)) {
        return
      }

      // watched even while it doesn't exist, so it is picked up once it is created
      this.addWatchFile(translationsFile)

      const lang = id.slice(prefix.length + 2)
      if (lang) {
        return `export default ${JSON.stringify(readTranslations(translationsFile)[lang] || {})}`
      }

      const loaders = languagesOf(readTranslations(translationsFile)).map(
        (lang) =>
          `${JSON.stringify(lang)}: () => import(${JSON.stringify(`${prefix}/${lang}`)}).then((m) => m.default)`
      )
      return `export default {\n${loaders.join(',\n')}\n}`
    }
  }
}
