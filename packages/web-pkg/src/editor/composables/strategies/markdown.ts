import type { Extension, JSONContent } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import StarterKit from '@tiptap/starter-kit'
import Document from '@tiptap/extension-document'
import { MarkdownManager } from '@tiptap/markdown'
import { Marked } from 'marked'
import type { marked as markedDefault } from 'marked'
import Image from '@tiptap/extension-image'
import FindAndReplace from '@tiptap/extension-find-and-replace'
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table'
import TaskItem from '@tiptap/extension-task-item'
import { useGettext } from 'vue3-gettext'
import { EditorAction, EditorActionGroup, useEditorActions } from '../useEditorActions'
import { TextEditorState } from '../../types'
import {
  createCodeBlockLowlight,
  createLinkExtension,
  createTableOfContentsExtension,
  createMarkdownClipboardExtension,
  escapeImageHtmlAttribute,
  formatMarkdownLinkTarget,
  Frontmatter,
  HtmlBlock,
  HtmlInline,
  imageFileHandlerExtension,
  MarkdownCode,
  MarkdownListItem,
  MarkdownOrderedList,
  MarkdownParagraph,
  MarkdownTaskList,
  MarkdownWithMinimalTextEscaping,
  registerFrontmatterTokenizer,
  registerMarkdownHtmlTokenizer,
  registerMarkdownListTokenizer,
  withMinimalTextEscaping
} from '../../extensions'
import {
  ContentTypeStrategy,
  ContentTypeStrategyOptions,
  ExtensionsOptions,
  SerializeOptions
} from './types'

export const useStrategyMarkdown = (
  editorState: TextEditorState,
  { renderHtml = false }: ContentTypeStrategyOptions = {}
): ContentTypeStrategy => {
  const { $gettext } = useGettext()

  // Every `MarkdownManager` appends its extensions' tokenizers to the marked
  // instance it is given and never removes them. Left to the default, that is a
  // process wide singleton which grows with every editor opened and keeps each
  // manager it ever saw alive. Holding our own instance bounds both to the
  // lifetime of this strategy.
  const instance = new Marked()
  registerFrontmatterTokenizer(instance)
  registerMarkdownListTokenizer(instance)
  registerMarkdownHtmlTokenizer(instance, { keepSource: !renderHtml })
  // Cast because tiptap types the option as the default export, which carries a
  // `getDefaults` helper a plain instance lacks. The manager never calls it: it
  // only touches `use`, `setOptions`, `Lexer`, `lexer` and `defaults`.
  const marked = instance as unknown as typeof markedDefault

  const editorContentType = () => {
    return 'markdown'
  }

  // `editor.getMarkdown()` is just `MarkdownManager.serialize(editor.getJSON())`.
  // Holding our own manager lets us render a document with no editor attached.
  // Built lazily and once: it only reads the extensions' markdown specs, which
  // never change for a given strategy.
  let markdownManager: MarkdownManager | null = null
  // The document can't hold the file's final newline and the serializer never
  // writes one, so remember whether the loaded file had it.
  let finalNewline = true
  const serialize = (doc: ProseMirrorNode, options: SerializeOptions = {}): string => {
    markdownManager ??= withMinimalTextEscaping(
      new MarkdownManager({ marked, extensions: extensions() })
    )
    const markdown = markdownManager.serialize(doc.toJSON())
    if (!markdown || markdown.endsWith('\n') || !(options.finalNewline ?? finalNewline)) {
      return markdown
    }
    return `${markdown}\n`
  }

  const deserialize = (content: string): string => {
    finalNewline = !content || content.endsWith('\n')
    return content
  }

  const extensions = (options?: ExtensionsOptions): Extension[] => {
    const markdownImage = Image.extend({
      renderMarkdown: (node: JSONContent) => {
        const src = (node.attrs?.src as string | undefined) ?? ''
        const alt = (node.attrs?.alt as string | undefined) ?? ''
        const title = (node.attrs?.title as string | undefined) ?? ''
        const width = node.attrs?.width
        const height = node.attrs?.height

        if (width || height) {
          const sizeAttributes = [
            width ? `width="${width}"` : '',
            height ? `height="${height}"` : ''
          ]
            .filter(Boolean)
            .join(' ')
          const titleAttribute = title ? ` title="${escapeImageHtmlAttribute(title)}"` : ''
          const altAttribute = alt ? ` alt="${escapeImageHtmlAttribute(alt)}"` : ''
          return `<img src="${escapeImageHtmlAttribute(src)}"${altAttribute}${titleAttribute} ${sizeAttributes} />`
        }

        return `![${alt.replace(/[[\]]/g, '\\$&')}](${formatMarkdownLinkTarget(src, title)})`
      }
    }).configure({
      // Markdown images are inline, e.g. next to text or in table cells. As blocks
      // they make their paragraph invalid and the yjs binding drops it.
      // FIXME: see https://github.com/ueberdosis/tiptap/issues/8714
      inline: true,
      allowBase64: true,
      resize: {
        enabled: true,
        minWidth: 50,
        minHeight: 50,
        alwaysPreserveAspectRatio: true
      }
    })

    return [
      StarterKit.configure({
        link: false,
        code: false,
        codeBlock: false,
        document: false,
        paragraph: false,
        listItem: false,
        orderedList: false,
        undoRedo: options?.yjs ? false : undefined
      }),
      MarkdownCode,
      MarkdownParagraph,
      MarkdownListItem,
      MarkdownOrderedList,
      // Frontmatter is metadata about the document, it only ever belongs at the
      // top. Spelled as an alternation rather than `frontmatter? block+` so that
      // a document holding nothing but metadata is valid too. `block+` has to
      // come first: ProseMirror fills an empty document from the leading
      // alternative, and that must be a paragraph rather than a metadata block.
      Document.extend({ content: 'block+ | (frontmatter block*)' }),
      Frontmatter,
      ...(renderHtml ? [] : [HtmlBlock, HtmlInline]),
      createCodeBlockLowlight(),
      MarkdownWithMinimalTextEscaping.configure({ marked }),
      createMarkdownClipboardExtension(),
      createLinkExtension(),
      Table.configure({ resizable: false }),
      TableRow,
      TableCell,
      TableHeader,
      MarkdownTaskList,
      TaskItem.configure({ nested: true }),
      markdownImage,
      imageFileHandlerExtension(),
      FindAndReplace,
      createTableOfContentsExtension(editorState)
    ]
  }

  const {
    undo,
    redo,
    zoomMenu,
    print,
    toggleSourceMode,
    bold,
    italic,
    strikethrough,
    codeInline,
    heading,
    paragraph,
    heading1,
    heading2,
    heading3,
    heading4,
    blockquote,
    codeBlock,
    mermaidDiagram,
    bulletList,
    orderedList,
    taskList,
    horizontalRule,
    link,
    menuEmoji,
    frontmatter,
    image,
    menuSearchAndReplace,
    imageUrl,
    imageUpload,
    imageCloud,
    createTable,
    addRowBefore,
    addRowAfter,
    deleteRow,
    addColumnBefore,
    addColumnAfter,
    deleteColumn,
    toggleHeaderRow,
    deleteTable
  } = useEditorActions(editorState)
  /**
   * Actions that still make sense while the caret sits in the frontmatter block.
   * Everything else formats or inserts content, and the block holds raw metadata
   * text that none of it applies to.
   *
   * This is an allowlist on purpose: an action added later is restricted until
   * someone decides it belongs here.
   */
  const actionsAllowedInFrontmatter = new Set([
    'undo',
    'redo',
    'menu-zoom',
    'zoom-in',
    'zoom-out',
    'zoom-reset',
    'source-mode',
    'menu-search-and-replace',
    'print',
    'frontmatter',
    'menu-emoji'
  ])

  const restrictInFrontmatter = (action: EditorAction): EditorAction => {
    const childActions = action.childActions?.map(restrictInFrontmatter)

    if (actionsAllowedInFrontmatter.has(action.id)) {
      return childActions ? { ...action, childActions } : action
    }

    const { isEnabled } = action

    return {
      ...action,
      ...(childActions && { childActions }),
      isEnabled: (editor) => !editor.isActive('frontmatter') && (isEnabled?.(editor) ?? true)
    }
  }

  const editorActionGroups = (): EditorActionGroup[] => {
    const groups: EditorActionGroup[] = [
      {
        id: 'navigation',
        title: $gettext('Navigation'),
        actions: [undo(), redo(), zoomMenu()]
      },
      {
        id: 'view-options',
        title: $gettext('View options'),
        actions: [toggleSourceMode()]
      },
      {
        id: 'formatting',
        title: $gettext('Formatting'),
        actions: [
          heading(),
          paragraph(),
          heading1(),
          heading2(),
          heading3(),
          heading4(),
          blockquote(),
          codeBlock(),
          bold(),
          italic(),
          strikethrough(),
          codeInline()
        ]
      },
      {
        id: 'lists',
        title: $gettext('Lists'),
        actions: [bulletList(), orderedList(), taskList()]
      },
      {
        id: 'insert',
        title: $gettext('Insert'),
        actions: [
          link(),
          image(),
          imageUrl(),
          imageUpload(),
          imageCloud(),
          createTable(),
          mermaidDiagram(),
          toggleHeaderRow(),
          addRowBefore(),
          addRowAfter(),
          deleteRow(),
          addColumnBefore(),
          addColumnAfter(),
          deleteColumn(),
          deleteTable(),
          horizontalRule(),
          menuEmoji(),
          frontmatter()
        ]
      },
      {
        id: 'search',
        title: $gettext('Search'),
        actions: [menuSearchAndReplace()]
      },
      {
        id: 'export',
        title: $gettext('Export'),
        actions: [print()]
      }
    ]

    return groups.map((group) => ({
      ...group,
      actions: group.actions.map(restrictInFrontmatter)
    }))
  }

  return {
    editorContentType,
    serialize,
    deserialize,
    extensions,
    editorActionGroups
  }
}
