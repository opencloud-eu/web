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
      expect(getApi('const count = 1')).toEqual({ props: [], emits: [], slots: [] })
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
