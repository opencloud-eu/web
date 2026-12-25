import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defaultPlugins } from '@opencloud-eu/web-test-helpers'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import MermaidPreview from '../../../../src/editor/components/MermaidPreview.vue'
import { useThemeStore } from '../../../../src/composables/piniaStores'
import { MermaidSandboxError } from '../../../../src/editor/helpers/mermaid'

const renderMermaidMock = vi.fn()
const releaseSandboxMock = vi.fn()
vi.mock('../../../../src/editor/helpers/mermaid', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../src/editor/helpers/mermaid')>()),
  renderMermaid: (...args: unknown[]) => renderMermaidMock(...args),
  retainMermaidSandbox: () => releaseSandboxMock
}))

function diagram(svg: string) {
  return { src: `data:image/svg+xml,${svg}`, style: { width: '200px' } }
}

const announceMock = vi.fn()
// exposes a spy as the announce method, so the tests can check what gets announced
const OcHiddenAnnouncerStub = defineComponent({
  setup(_, { expose }) {
    expose({ announce: announceMock })
    return () => h('span')
  }
})

enableAutoUnmount(afterEach)

function mountPreview(code: string, isDark = false) {
  return mount(MermaidPreview, {
    props: { code },
    attachTo: document.body,
    global: {
      plugins: [
        ...defaultPlugins({
          piniaOptions: { themeState: { currentTheme: { isDark } as any } }
        })
      ],
      stubs: { OcHiddenAnnouncer: OcHiddenAnnouncerStub }
    }
  })
}

describe('MermaidPreview', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    renderMermaidMock.mockImplementation((code: string) =>
      Promise.resolve(diagram(`<svg>${code}</svg>`))
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    renderMermaidMock.mockReset()
    releaseSandboxMock.mockReset()
    announceMock.mockReset()
  })

  it('renders the diagram right away', async () => {
    const wrapper = mountPreview('pie')
    await flushPromises()

    expect(renderMermaidMock).toHaveBeenCalledWith('pie', { dark: false })
    expect(wrapper.find('img').attributes('src')).toContain('<svg>pie</svg>')
    expect(wrapper.emitted('update:failed')).toBeUndefined()
  })

  it('shows the diagram as an image, never as part of the document', async () => {
    const wrapper = mountPreview('pie')
    await flushPromises()

    const image = wrapper.find('img')
    expect(image.attributes('alt')).toBe('')
    expect(image.attributes('draggable')).toBe('false')
    expect(image.attributes('style')).toContain('width: 200px')
    expect(wrapper.find('svg').exists()).toBe(false)
    expect(wrapper.find('iframe').exists()).toBe(false)
  })

  it('releases the sandbox when it gets unmounted', async () => {
    const wrapper = mountPreview('pie')
    await flushPromises()
    expect(releaseSandboxMock).not.toHaveBeenCalled()

    wrapper.unmount()

    expect(releaseSandboxMock).toHaveBeenCalledOnce()
  })

  it('debounces renders while the code changes', async () => {
    const wrapper = mountPreview('pie')
    await flushPromises()

    await wrapper.setProps({ code: 'pie title A' })
    await wrapper.setProps({ code: 'pie title AB' })
    expect(renderMermaidMock).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(300)
    await flushPromises()

    expect(renderMermaidMock).toHaveBeenCalledTimes(2)
    expect(renderMermaidMock).toHaveBeenLastCalledWith('pie title AB', { dark: false })
    expect(wrapper.find('img').attributes('src')).toContain('pie title AB')
  })

  it('re-renders when the theme changes', async () => {
    mountPreview('pie')
    await flushPromises()

    useThemeStore().currentTheme = { isDark: true } as any
    await flushPromises()

    expect(renderMermaidMock).toHaveBeenLastCalledWith('pie', { dark: true })
  })

  it('shows the error and keeps the last diagram when the code is invalid', async () => {
    const wrapper = mountPreview('pie')
    await flushPromises()

    renderMermaidMock.mockRejectedValue(new Error('Parse error on line 1'))
    await wrapper.setProps({ code: 'pie oops' })
    vi.advanceTimersByTime(300)
    await flushPromises()

    expect(wrapper.find('.text-editor-mermaid-error').text()).toContain('Parse error on line 1')
    expect(wrapper.find('img').attributes('src')).toContain('<svg>pie</svg>')
    expect(wrapper.find('.text-editor-mermaid-diagram').classes()).toContain('opacity-50')
    // the last good diagram still counts as rendered
    expect(wrapper.emitted('update:failed')).toBeUndefined()
  })

  it('does not show the technical details of a sandbox failure', async () => {
    renderMermaidMock.mockRejectedValue(new MermaidSandboxError('Failed to load mermaid (404)'))
    const wrapper = mountPreview('pie')
    await flushPromises()

    expect(wrapper.find('.text-editor-mermaid-error').text()).toBe(
      'The diagram could not be rendered.'
    )
  })

  it('reports a failure while no diagram could be rendered', async () => {
    renderMermaidMock.mockRejectedValue(new Error('Parse error'))
    const wrapper = mountPreview('pie oops')
    await flushPromises()

    expect(wrapper.emitted('update:failed')).toEqual([[true]])
    expect(wrapper.find('.text-editor-mermaid-diagram').isVisible()).toBe(false)

    renderMermaidMock.mockResolvedValue(diagram('<svg>fixed</svg>'))
    await wrapper.setProps({ code: 'pie' })
    vi.advanceTimersByTime(300)
    await flushPromises()

    expect(wrapper.emitted('update:failed')!.at(-1)).toEqual([false])
  })

  it('ignores a render that finished after a newer one', async () => {
    let resolveFirst: (rendered: ReturnType<typeof diagram>) => void
    renderMermaidMock.mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)))
    const wrapper = mountPreview('pie')

    await wrapper.setProps({ code: 'pie title new' })
    vi.advanceTimersByTime(300)
    await flushPromises()
    resolveFirst!(diagram('<svg>old</svg>'))
    await flushPromises()

    expect(wrapper.find('img').attributes('src')).toContain('pie title new')
  })

  it('hides the diagram from screen readers', async () => {
    const wrapper = mountPreview('pie')
    await flushPromises()

    expect(wrapper.find('.text-editor-mermaid-diagram').attributes('aria-hidden')).toBe('true')
  })

  it('announces the settled error after editing', async () => {
    const wrapper = mountPreview('pie')
    await flushPromises()

    renderMermaidMock.mockRejectedValue(new Error('Parse error 1'))
    await wrapper.setProps({ code: 'pie o' })
    vi.advanceTimersByTime(300)
    await flushPromises()
    renderMermaidMock.mockRejectedValue(new Error('Parse error 2'))
    await wrapper.setProps({ code: 'pie oo' })
    vi.advanceTimersByTime(300)
    await flushPromises()
    expect(announceMock).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1000)

    expect(announceMock).toHaveBeenCalledTimes(1)
    expect(announceMock).toHaveBeenCalledWith('The diagram could not be rendered: Parse error 2')
    expect(wrapper.find('.text-editor-mermaid-error').attributes('role')).toBeUndefined()
  })

  it('does not announce an error that got fixed in time', async () => {
    const wrapper = mountPreview('pie')
    await flushPromises()

    renderMermaidMock.mockRejectedValue(new Error('Parse error'))
    await wrapper.setProps({ code: 'pie o' })
    vi.advanceTimersByTime(300)
    await flushPromises()
    renderMermaidMock.mockResolvedValue(diagram('<svg>fixed</svg>'))
    await wrapper.setProps({ code: 'pie' })
    vi.advanceTimersByTime(300)
    await flushPromises()
    vi.advanceTimersByTime(1000)

    expect(announceMock).not.toHaveBeenCalled()
  })

  it('does not announce an error of the initial render', async () => {
    renderMermaidMock.mockRejectedValue(new Error('Parse error'))
    const wrapper = mountPreview('pie oops')
    await flushPromises()
    vi.advanceTimersByTime(1000)

    expect(wrapper.find('.text-editor-mermaid-error').exists()).toBe(true)
    expect(announceMock).not.toHaveBeenCalled()
  })

  it('renders nothing for empty code', async () => {
    const wrapper = mountPreview('  ')
    await flushPromises()

    expect(renderMermaidMock).not.toHaveBeenCalled()
    expect(wrapper.find('.text-editor-mermaid-diagram').isVisible()).toBe(false)
  })
})
