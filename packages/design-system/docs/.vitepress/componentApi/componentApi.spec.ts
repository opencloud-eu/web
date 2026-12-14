import fs from 'fs'
import os from 'os'
import path from 'path'
import { getComponentApi, getComponentFile } from './componentApi'

describe('componentApi', () => {
  let dir: string

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'component-api-'))
  })

  afterEach(() => {
    fs.rmSync(dir, { recursive: true })
  })

  function getApi(script: string, attributes = '') {
    const file = path.join(dir, 'Component.vue')
    fs.writeFileSync(file, `<script setup lang="ts"${attributes}>\n${script}\n</script>\n`)
    return getComponentApi(file)
  }

  describe('getComponentApi', () => {
    it('reads the properties', () => {
      const { props } = getApi(`
        export interface Props {
          /**
           * @docs The label of the button.
           */
          label: string
          /**
           * @docs The size of the button.
           * @default medium
           */
          size?: 'small' | 'medium'
        }
      `)

      expect(props).toEqual([
        {
          name: 'label',
          required: true,
          type: 'string',
          description: 'The label of the button.',
          default: ''
        },
        {
          name: 'size',
          required: false,
          type: "'small' | 'medium'",
          description: 'The size of the button.',
          default: 'medium'
        }
      ])
    })

    it('reads the emits', () => {
      const { emits } = getApi(`
        export interface Emits {
          /**
           * @docs Emitted when the button is clicked.
           */
          (e: 'click', event: MouseEvent): void
        }
      `)

      expect(emits).toEqual([
        {
          name: 'click',
          type: "(e: 'click', event: MouseEvent): void",
          description: 'Emitted when the button is clicked.'
        }
      ])
    })

    it('reads the slots', () => {
      const { slots } = getApi(`
        export interface Slots {
          /**
           * @docs The content of the button.
           */
          default?: (props: { active: boolean }) => unknown
        }
      `)

      expect(slots).toEqual([
        {
          name: 'default',
          type: '(props: { active: boolean }) => unknown',
          description: 'The content of the button.'
        }
      ])
    })

    it('has nothing for a component without props, emits and slots', () => {
      expect(getApi('const count = 1')).toEqual({
        typeParameters: [],
        props: [],
        emits: [],
        slots: []
      })
    })
  })

  describe('type parameters', () => {
    it('reads them with what they extend, their default and their description', () => {
      const { typeParameters } = getApi(
        `
        /**
         * @template T Type of an option.
         * @template M Whether several options can be selected.
         */
        export interface Props<T, M extends boolean> {
          options?: T[]
        }
      `,
        ' generic="T, M extends boolean = false"'
      )

      expect(typeParameters).toEqual([
        { name: 'T', constraint: '', default: '', description: 'Type of an option.' },
        {
          name: 'M',
          constraint: 'boolean',
          default: 'false',
          description: 'Whether several options can be selected.'
        }
      ])
    })

    it('has none for a component that is not generic', () => {
      const { typeParameters } = getApi('export interface Props {\n  label: string\n}')

      expect(typeParameters).toEqual([])
    })

    it('shows a property that sets a type parameter with the type it extends', () => {
      const { props } = getApi(
        'export interface Props<M extends boolean> {\n  multiple?: M & boolean\n}',
        ' generic="M extends boolean"'
      )

      expect(props[0].type).toBe('boolean')
    })

    it('keeps any other intersection as the type of a property', () => {
      const { props } = getApi(
        'export interface Props<T> {\n  option?: T & { id: string }\n}',
        ' generic="T"'
      )

      expect(props[0].type).toBe('T & { id: string }')
    })
  })

  describe('getComponentFile', () => {
    it('finds the file of a component', () => {
      expect(getComponentFile('OcSpinner')).toMatch(/OcSpinner[\\/]OcSpinner\.vue$/)
    })

    it('finds nothing for a name that is no component', () => {
      expect(getComponentFile('OcNothing')).toBeUndefined()
    })
  })
})
