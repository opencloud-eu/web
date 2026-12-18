import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { ResolvedConfig } from 'vite'
import { l10nPlugin } from '../../../src/plugins/l10n'

type TestPlugin = {
  configResolved: (config: ResolvedConfig) => void
  resolveId: (id: string) => string | undefined
  load: (this: { addWatchFile: (file: string) => void }, id: string) => string | undefined
}

const translations = {
  en: { Hello: 'Hello' },
  de: { Hello: 'Hallo' },
  fr: { Hello: 'Bonjour' },
  it: {}
}

let root: string

function getPlugin(projectRoot = root) {
  const plugin = l10nPlugin() as unknown as TestPlugin
  plugin.configResolved({ root: projectRoot } as ResolvedConfig)
  const addWatchFile = vi.fn()
  return {
    addWatchFile,
    load: (id: string) => plugin.load.call({ addWatchFile }, `\0${id}`),
    resolveId: plugin.resolveId
  }
}

describe('l10nPlugin', () => {
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'l10n-'))
    mkdirSync(join(root, 'l10n'))
    writeFileSync(join(root, 'l10n', 'translations.json'), JSON.stringify(translations))
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('resolves the l10n modules only', () => {
    const { resolveId } = getPlugin()

    expect(resolveId('virtual:l10n')).toBe('\0virtual:l10n')
    expect(resolveId('virtual:l10n/de')).toBe('\0virtual:l10n/de')
    expect(resolveId('virtual:other')).toBeUndefined()
  })

  it('generates a loader per language without english and empty languages', () => {
    const code = getPlugin().load('virtual:l10n')

    expect(code).toContain(`"de": () => import("virtual:l10n/de")`)
    expect(code).toContain(`"fr": () => import("virtual:l10n/fr")`)
    expect(code).not.toContain('"en"')
    expect(code).not.toContain('"it"')
  })

  it('generates the messages of one language', () => {
    const code = getPlugin().load('virtual:l10n/de')

    expect(JSON.parse(code.replace('export default ', ''))).toEqual(translations.de)
  })

  it('generates empty messages for an unknown language', () => {
    expect(getPlugin().load('virtual:l10n/xx')).toBe('export default {}')
  })

  it('generates no loaders without a translations file', () => {
    rmSync(join(root, 'l10n'), { recursive: true })

    expect(getPlugin().load('virtual:l10n')).toBe('export default {\n\n}')
  })

  it('reads and watches the translations file of the project root', () => {
    const { addWatchFile, load } = getPlugin()
    load('virtual:l10n')

    expect(addWatchFile).toHaveBeenCalledWith(join(root, 'l10n', 'translations.json'))
  })

  it('ignores other modules', () => {
    expect(getPlugin().load('virtual:other')).toBeUndefined()
  })
})
