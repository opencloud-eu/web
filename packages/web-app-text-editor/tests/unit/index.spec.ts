import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import type { ClassicApplicationScript } from '@opencloud-eu/web-pkg'
import textEditorApp from '../../src/index'

vi.mock('virtual:l10n/web-app-text-editor', () => ({ default: {} }))

describe('text editor app', () => {
  it('opens files that are being processed', () => {
    let script: ClassicApplicationScript
    getComposableWrapper(() => {
      script = textEditorApp.setup({ applicationConfig: {} })
    })

    const { extensions } = script.appInfo
    expect(extensions.length).toBeGreaterThan(0)
    expect(extensions.every(({ canOpenWhileProcessing }) => canOpenWhileProcessing)).toBe(true)
  })
})
