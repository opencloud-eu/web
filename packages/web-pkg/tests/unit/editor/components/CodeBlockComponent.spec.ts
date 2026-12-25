import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defaultPlugins } from '@opencloud-eu/web-test-helpers'
import { defineComponent } from 'vue'
import { afterEach, vi } from 'vitest'
import CodeBlockComponent from '../../../../src/editor/components/CodeBlockComponent.vue'

vi.mock('@tiptap/vue-3', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tiptap/vue-3')>()

  return {
    ...actual,
    NodeViewContent: defineComponent({
      name: 'NodeViewContent',
      template: '<div class="mock-node-view-content" />'
    }),
    NodeViewWrapper: defineComponent({
      name: 'NodeViewWrapper',
      template: '<div class="mock-node-view-wrapper"><slot /></div>'
    }),
    nodeViewProps: {
      editor: { type: Object, required: true },
      node: { type: Object, required: true },
      extension: { type: Object, required: true },
      updateAttributes: { type: Function, required: true }
    }
  }
})

enableAutoUnmount(afterEach)

function mountCodeBlock(isEditable: boolean, language: string | null = null, textContent = '') {
  const updateAttributes = vi.fn()

  const wrapper = mount(CodeBlockComponent, {
    props: {
      view: {} as any,
      selected: false,
      editor: { isEditable } as any,
      node: { attrs: { language }, textContent } as any,
      decorations: [],
      innerDecorations: {} as any,
      extension: {
        options: {
          lowlight: {
            listLanguages: () => ['javascript', 'typescript']
          }
        }
      } as any,
      getPos: () => 0,
      deleteNode: vi.fn(),
      updateAttributes,
      HTMLAttributes: {}
    },
    global: {
      plugins: [...defaultPlugins()],
      stubs: { MermaidPreview: true }
    },
    attachTo: document.body
  })

  return { wrapper, updateAttributes }
}

describe('CodeBlockComponent', () => {
  it('disables language select in readonly mode', () => {
    const { wrapper } = mountCodeBlock(false)
    const select = wrapper.find('.text-editor-code-block-select')

    expect(select.attributes('disabled')).toBeDefined()
  })

  it('updates language when editor is editable', async () => {
    const { wrapper, updateAttributes } = mountCodeBlock(true)
    const select = wrapper.find('.text-editor-code-block-select')

    await select.setValue('typescript')

    expect(updateAttributes).toHaveBeenCalledWith({ language: 'typescript' })
  })

  it('selects languages that are not part of the list, like aliases', () => {
    const { wrapper } = mountCodeBlock(true, 'js')
    const select = wrapper.find<HTMLSelectElement>('.text-editor-code-block-select')

    expect(select.element.value).toBe('js')
  })

  it('gives the code block textbox an accessible name', () => {
    const { wrapper } = mountCodeBlock(true)
    const textbox = wrapper.find('pre[role="textbox"]')

    expect(textbox.attributes('aria-label')).toBe('Code block')
  })

  describe('mermaid diagrams', () => {
    function findPreview(wrapper: ReturnType<typeof mountCodeBlock>['wrapper']) {
      return wrapper.findComponent({ name: 'MermaidPreview' })
    }

    it('shows a preview below the code while editing', () => {
      const { wrapper } = mountCodeBlock(true, 'mermaid', 'pie')

      expect(findPreview(wrapper).props('code')).toBe('pie')
      expect(wrapper.find('pre').classes()).not.toContain('sr-only')
      expect(wrapper.find('.text-editor-code-block-select').exists()).toBe(true)
    })

    it('shows the code while editing even if the diagram fails', async () => {
      const { wrapper } = mountCodeBlock(true, 'mermaid', 'pie oops')
      await findPreview(wrapper).vm.$emit('update:failed', true)

      expect(wrapper.find('pre').classes()).not.toContain('sr-only')
    })

    it('shows only the diagram in readonly mode, also while it renders', () => {
      const { wrapper } = mountCodeBlock(false, 'mermaid', 'pie')

      expect(findPreview(wrapper).exists()).toBe(true)
      expect(wrapper.find('.text-editor-code-block-select').exists()).toBe(false)
      expect(wrapper.find('span.sr-only').exists()).toBe(false)
    })

    it('keeps the code available to screen readers in readonly mode', () => {
      const { wrapper } = mountCodeBlock(false, 'mermaid', 'pie')
      const code = wrapper.find('pre')

      expect(code.classes()).toContain('sr-only')
      expect(code.isVisible()).toBe(true)
      expect(code.attributes('aria-hidden')).toBeUndefined()
    })

    it('labels the code as diagram source in readonly mode, without the removed hint', () => {
      const { wrapper } = mountCodeBlock(false, 'mermaid', 'pie')
      const code = wrapper.find('pre')

      expect(code.attributes('aria-label')).toBe('Mermaid diagram source')
      expect(code.attributes('aria-describedby')).toBeUndefined()
    })

    it('describes the code by the exit hint while editing', () => {
      const { wrapper } = mountCodeBlock(true, 'mermaid', 'pie')
      const hintId = wrapper.find('span.sr-only').attributes('id')

      expect(wrapper.find('pre').attributes('aria-describedby')).toBe(hintId)
    })

    it('shows the code in readonly mode if the diagram fails to render', async () => {
      const { wrapper } = mountCodeBlock(false, 'mermaid', 'pie oops')
      await findPreview(wrapper).vm.$emit('update:failed', true)

      expect(wrapper.find('pre').classes()).not.toContain('sr-only')
      expect(findPreview(wrapper).exists()).toBe(true)
    })

    it('hides the code again in readonly mode once the diagram renders', async () => {
      const { wrapper } = mountCodeBlock(false, 'mermaid', 'pie')
      await findPreview(wrapper).vm.$emit('update:failed', true)
      await findPreview(wrapper).vm.$emit('update:failed', false)

      expect(wrapper.find('pre').classes()).toContain('sr-only')
    })

    it('shows no preview for other languages', () => {
      const { wrapper } = mountCodeBlock(true, 'javascript', 'pie')

      expect(findPreview(wrapper).exists()).toBe(false)
    })
  })
})
