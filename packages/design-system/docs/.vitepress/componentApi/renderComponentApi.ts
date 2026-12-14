import path from 'path'
import { getComponentApi, getComponentFile } from './componentApi'
import { ComponentApi } from './types'

type Column<T> = { title: string; render: (item: T) => string }

function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// v-pre keeps Vue from reading a type like `{{ a: string }}` as an interpolation
function text(content: string) {
  return `<span v-pre>${escapeHtml(content)}</span>`
}

function code(content: string) {
  return content ? `<code v-pre>${escapeHtml(content)}</code>` : ''
}

function description(content = '', defaultValue = '') {
  const html = escapeHtml(content).replace(/`([^`]+)`/g, '<code>$1</code>')
  const defaults = defaultValue ? ` Defaults to <code>${escapeHtml(defaultValue)}</code>.` : ''
  return `<span v-pre>${html}${defaults}</span>`
}

function heading(title: string) {
  const id = title.toLowerCase().replace(/\s+/g, '-')
  const label = `Permalink to &quot;${title}&quot;`
  return `<h2 id="${id}" tabindex="-1">${title} <a class="header-anchor" href="#${id}" aria-label="${label}">&ZeroWidthSpace;</a></h2>`
}

// the row height and the padding of the first cell are the ones of `oc-table`
function row(cells: string[], tag: string) {
  const html = cells.map((content, index) => {
    return `<${tag}${index === 0 ? ' class="ps-2"' : ''}>${content}</${tag}>`
  })
  return `<oc-table-tr class="h-10.5">${html.join('')}</oc-table-tr>`
}

function table<T>(items: T[], columns: Column<T>[]) {
  const head = row(
    columns.map(({ title }) => title),
    'oc-table-th'
  )
  const rows = items.map((item) => {
    return row(
      columns.map(({ render }) => render(item)),
      'oc-table-td'
    )
  })
  return (
    '<oc-table-simple class="component-api-table">' +
    `<oc-table-head>${head}</oc-table-head>` +
    `<oc-table-body>${rows.join('')}</oc-table-body>` +
    '</oc-table-simple>'
  )
}

function section<T>(title: string, items: T[], columns: Column<T>[]) {
  const content = items.length
    ? table(items, columns)
    : `<p>This component doesn't define ${title.toLowerCase()}.</p>`
  return heading(title) + content
}

export function renderComponentApi({ typeParameters, props, emits, slots }: ComponentApi) {
  const nameColumn = { title: 'Name', render: (item: { name: string }) => text(item.name) }
  const typeColumn = { title: 'Type', render: (item: { type: string }) => code(item.type) }
  const descriptionColumn = {
    title: 'Description',
    render: (item: { description?: string; default?: string }) =>
      description(item.description, item.default)
  }

  return [
    typeParameters.length
      ? section('Type parameters', typeParameters, [
          nameColumn,
          { title: 'Extends', render: ({ constraint }) => code(constraint) },
          descriptionColumn
        ])
      : '',
    section('Properties', props, [
      nameColumn,
      { title: 'Required', render: ({ required }) => String(required) },
      typeColumn,
      descriptionColumn
    ]),
    section('Emits', emits, [nameColumn, typeColumn, descriptionColumn]),
    section('Slots', slots, [nameColumn, typeColumn, descriptionColumn])
  ].join('\n')
}

/** the API sections of the component a page is about, which becomes a dependency of the page */
export function renderComponentApiOfPage(page: { path: string; includes: string[] }) {
  const file = getComponentFile(path.basename(page.path, '.md'))
  if (!file) {
    return ''
  }
  // lets VitePress render the page again when the component changes
  page.includes.push(file.replace(/\\/g, '/'))
  return renderComponentApi(getComponentApi(file))
}
