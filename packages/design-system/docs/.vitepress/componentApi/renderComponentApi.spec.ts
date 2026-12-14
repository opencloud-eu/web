import { renderComponentApi, renderComponentApiOfPage } from './renderComponentApi'
import { ComponentApi } from './types'

function getApi(api: Partial<ComponentApi> = {}): ComponentApi {
  return { typeParameters: [], props: [], emits: [], slots: [], ...api }
}

function getSection(html: string, id: string) {
  const [, section = ''] = html.split(`<h2 id="${id}"`)
  return section.split('<h2 ')[0]
}

describe('renderComponentApi', () => {
  it('gives every section a heading with an anchor', () => {
    const html = renderComponentApi(getApi())

    expect(html.match(/<h2 id="[^"]+"/g)).toEqual([
      '<h2 id="properties"',
      '<h2 id="emits"',
      '<h2 id="slots"'
    ])
    expect(html).toContain('<a class="header-anchor" href="#properties"')
  })

  it('says that a component defines none of something', () => {
    const html = renderComponentApi(getApi())

    expect(getSection(html, 'properties')).toContain("This component doesn't define properties.")
    expect(getSection(html, 'emits')).toContain("This component doesn't define emits.")
    expect(getSection(html, 'slots')).toContain("This component doesn't define slots.")
  })

  it('renders a row for a property', () => {
    const html = renderComponentApi(
      getApi({
        props: [{ name: 'size', required: false, type: 'string', description: 'The size.' }]
      })
    )
    const properties = getSection(html, 'properties')

    expect(properties.match(/<oc-table-th[ >]/g)).toHaveLength(4)
    expect(properties).toContain('<span v-pre>size</span>')
    expect(properties).toContain('<oc-table-td>false</oc-table-td>')
    expect(properties).toContain('<code v-pre>string</code>')
    expect(properties).toContain('<span v-pre>The size.</span>')
  })

  it('renders rows for emits and slots', () => {
    const html = renderComponentApi(
      getApi({
        emits: [{ name: 'click', type: "(e: 'click'): void", description: 'Emitted on click.' }],
        slots: [{ name: 'default', type: '() => unknown', description: 'The content.' }]
      })
    )

    expect(getSection(html, 'emits')).toContain('<span v-pre>click</span>')
    expect(getSection(html, 'emits')).toContain('<span v-pre>Emitted on click.</span>')
    expect(getSection(html, 'slots')).toContain('<span v-pre>default</span>')
    expect(getSection(html, 'slots')).toContain('<code v-pre>() =&gt; unknown</code>')
  })

  it('adds the default of a property to its description', () => {
    const html = renderComponentApi(
      getApi({
        props: [
          {
            name: 'size',
            required: false,
            type: 'string',
            description: 'The size.',
            default: 'medium'
          }
        ]
      })
    )

    expect(html).toContain('<span v-pre>The size. Defaults to <code>medium</code>.</span>')
  })

  it('renders text in backticks of a description as code', () => {
    const html = renderComponentApi(
      getApi({
        props: [{ name: 'size', required: false, type: 'string', description: 'Like `small`.' }]
      })
    )

    expect(html).toContain('<span v-pre>Like <code>small</code>.</span>')
  })

  it('escapes HTML in names, types and descriptions', () => {
    const html = renderComponentApi(
      getApi({
        props: [
          { name: '"a&b"', required: true, type: 'Ref<T[]>', description: 'Not <b>bold</b>.' }
        ]
      })
    )

    expect(html).toContain('<span v-pre>&quot;a&amp;b&quot;</span>')
    expect(html).toContain('<code v-pre>Ref&lt;T[]&gt;</code>')
    expect(html).toContain('<span v-pre>Not &lt;b&gt;bold&lt;/b&gt;.</span>')
  })
})

describe('type parameters', () => {
  it('have no section for a component without any', () => {
    expect(renderComponentApi(getApi())).not.toContain('<h2 id="type-parameters"')
  })

  it('have a section above the properties', () => {
    const html = renderComponentApi(
      getApi({
        typeParameters: [
          { name: 'M', constraint: 'boolean', default: 'false', description: 'Several options.' }
        ]
      })
    )
    const typeParameters = getSection(html, 'type-parameters')

    expect(html.indexOf('<h2 id="type-parameters"')).toBeLessThan(
      html.indexOf('<h2 id="properties"')
    )
    expect(typeParameters).toContain('>Extends</oc-table-th>')
    expect(typeParameters).toContain('<span v-pre>M</span>')
    expect(typeParameters).toContain('<code v-pre>boolean</code>')
    expect(typeParameters).toContain(
      '<span v-pre>Several options. Defaults to <code>false</code>.</span>'
    )
  })
})

describe('renderComponentApiOfPage', () => {
  it('renders the API of the component a page is about', () => {
    const page = { path: '/docs/components/OcSpinner/OcSpinner.md', includes: [] as string[] }

    expect(renderComponentApiOfPage(page)).toContain('<h2 id="properties"')
  })

  it('makes the component a dependency of the page', () => {
    const page = { path: '/docs/components/OcSpinner/OcSpinner.md', includes: [] as string[] }
    renderComponentApiOfPage(page)

    expect(page.includes).toEqual([expect.stringMatching(/\/OcSpinner\/OcSpinner\.vue$/)])
  })

  it('renders nothing for a page that is about no component', () => {
    const page = { path: '/docs/components/OcNothing/OcNothing.md', includes: [] as string[] }

    expect(renderComponentApiOfPage(page)).toBe('')
    expect(page.includes).toEqual([])
  })
})
