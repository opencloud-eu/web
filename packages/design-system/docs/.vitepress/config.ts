import { defineConfig } from 'vitepress'
import { searchForWorkspaceRoot } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import Container from 'markdown-it-container'
import path from 'path'
import { renderComponentApiOfPage } from './componentApi'
import { generateCSSVarsJson } from './generateCSSVarsJson'
import tailwindcss from '@tailwindcss/vite'

const projectRootDir = searchForWorkspaceRoot(process.cwd())

export default defineConfig({
  title: 'OpenCloud Design System',
  description: 'Design System for OpenCloud',
  base: '/design-system/',
  appearance: false,
  head: [['link', { rel: 'icon', href: '/logo.svg' }]],
  vite: {
    // Pinia (like Vue's own esm-bundler build) references Vue's compile-time
    // feature flags such as `__VUE_PROD_DEVTOOLS__`. VitePress externalizes deps
    // during SSR, so force-bundle Pinia to let Vite substitute those flags.
    ssr: {
      noExternal: ['pinia']
    },
    resolve: {
      alias: {
        // necessary to allow compiling our live code blocks
        'vue/server-renderer': path.resolve(
          projectRootDir,
          'node_modules/vue/server-renderer/index.js'
        ),
        vue: path.resolve(projectRootDir, 'node_modules/vue/dist/vue.esm-bundler.js')
      }
    },
    css: {
      postcss: {
        plugins: [
          {
            postcssPlugin: 'remove-base-css',
            Once(root, { result }) {
              if (result.opts.from?.endsWith('theme-default/styles/base.css')) {
                // remove the default VitePress base css because it would overwrite all Tailwind layers
                root.removeAll()
              }
            }
          }
        ]
      }
    },
    plugins: [
      tailwindcss(),
      generateCSSVarsJson(),
      viteStaticCopy({
        targets: (() => {
          return [
            {
              src: `${projectRootDir}/packages/design-system/src/assets/icons/*`,
              dest: `components/icons`,
              rename: { stripBase: 3 }
            }
          ]
        })()
      })
    ]
  },
  themeConfig: {
    logo: '/logo.svg',
    search: {
      provider: 'local'
    },
    sidebar: {
      '/': [
        {
          text: 'Getting Started',
          items: [
            {
              text: 'Installation',
              link: '/gettingStarted/installation'
            },
            {
              text: 'Usage',
              link: '/gettingStarted/usage'
            },
            {
              text: 'Tailwind migration (v4)',
              link: '/gettingStarted/tailwindMigration'
            }
          ]
        },
        {
          text: 'Design Tokens',
          items: [
            {
              text: 'Color roles',
              link: '/designTokens/colorRoles'
            }
          ]
        },
        {
          text: 'Components',
          base: '/components/',
          items: [
            {
              text: 'OcApplicationIcon',
              link: '/OcApplicationIcon'
            },
            {
              text: 'OcAvatar',
              link: '/OcAvatar'
            },
            {
              text: 'OcAvatarCount',
              link: '/OcAvatarCount'
            },
            {
              text: 'OcAvatarItem',
              link: '/OcAvatarItem'
            },
            {
              text: 'OcAvatars',
              link: '/OcAvatars'
            },
            {
              text: 'OcBottomDrawer',
              link: '/OcBottomDrawer'
            },
            {
              text: 'OcBreadcrumb',
              link: '/OcBreadcrumb'
            },
            {
              text: 'OcBubbleMenu',
              link: '/OcBubbleMenu'
            },
            {
              text: 'OcButton',
              link: '/OcButton'
            },
            {
              text: 'OcCard',
              link: '/OcCard'
            },
            {
              text: 'OcCheckbox',
              link: '/OcCheckbox'
            },
            {
              text: 'OcColorInput',
              link: '/OcColorInput'
            },
            {
              text: 'OcContextualHelper',
              link: '/OcContextualHelper'
            },
            {
              text: 'OcDatepicker',
              link: '/OcDatepicker'
            },
            {
              text: 'OcDefinitionList',
              link: '/OcDefinitionList'
            },
            {
              text: 'OcDrop',
              link: '/OcDrop'
            },
            {
              text: 'OcDropzone',
              link: '/OcDropzone'
            },
            {
              text: 'OcEmojiPicker',
              link: '/OcEmojiPicker'
            },
            {
              text: 'OcErrorLog',
              link: '/OcErrorLog'
            },
            {
              text: 'OcFloatingActionButton',
              link: '/OcFloatingActionButton'
            },
            {
              text: 'OcFileInput',
              link: '/OcFileInput'
            },
            {
              text: 'OcFilterChip',
              link: '/OcFilterChip'
            },
            {
              text: 'OcFilterHighlight',
              link: '/OcFilterHighlight'
            },
            {
              text: 'OcHiddenAnnouncer',
              link: '/OcHiddenAnnouncer'
            },
            {
              text: 'OcIcon',
              link: '/OcIcon'
            },
            {
              text: 'OcImage',
              link: '/OcImage'
            },
            {
              text: 'OcInfoDrop',
              link: '/OcInfoDrop'
            },
            {
              text: 'OcList',
              link: '/OcList'
            },
            {
              text: 'OcLoader',
              link: '/OcLoader'
            },
            {
              text: 'OcModal',
              link: '/OcModal'
            },
            {
              text: 'OcNotificationMessage',
              link: '/OcNotificationMessage'
            },
            {
              text: 'OcNotifications',
              link: '/OcNotifications'
            },
            {
              text: 'OcPageSize',
              link: '/OcPageSize'
            },
            {
              text: 'OcPagination',
              link: '/OcPagination'
            },
            {
              text: 'OcPaginationInline',
              link: '/OcPaginationInline'
            },
            {
              text: 'OcProgress',
              link: '/OcProgress'
            },
            {
              text: 'OcProgressPie',
              link: '/OcProgressPie'
            },
            {
              text: 'OcRadio',
              link: '/OcRadio'
            },
            {
              text: 'OcRange',
              link: '/OcRange'
            },
            {
              text: 'OcRecipient',
              link: '/OcRecipient'
            },
            {
              text: 'OcSearchBar',
              link: '/OcSearchBar'
            },
            {
              text: 'OcSection',
              link: '/OcSection'
            },
            {
              text: 'OcSelect',
              link: '/OcSelect'
            },
            {
              text: 'OcSpinner',
              link: '/OcSpinner'
            },
            {
              text: 'OcStatusIndicators',
              link: '/OcStatusIndicators'
            },
            {
              text: 'OcSwitch',
              link: '/OcSwitch'
            },
            {
              text: 'OcTable',
              link: '/OcTable'
            },
            {
              text: 'OcTableSimple',
              link: '/OcTableSimple'
            },
            {
              text: 'OcTag',
              link: '/OcTag'
            },
            {
              text: 'OcTextarea',
              link: '/OcTextarea'
            },
            {
              text: 'OcTextInput',
              link: '/OcTextInput'
            },
            {
              text: 'OcTree',
              link: '/OcTree'
            },
            {
              text: 'OcTreeItem',
              link: '/OcTreeItem'
            }
          ]
        }
      ]
    },
    socialLinks: [
      {
        icon: 'github',
        link: 'https://github.com/opencloud-eu/web/tree/main/packages/design-system'
      },
      {
        icon: 'matrix',
        link: 'https://app.element.io/#/room/#opencloud:matrix.org'
      }
    ]
  },
  markdown: {
    config: (md) => {
      md.use(Container, 'livecode', {
        render: (tokens: Array<Record<string, any>>, idx: number) => {
          if (tokens[idx].info.includes('livecode')) {
            const path = tokens[idx].attrs?.[0]?.[1]
            return `<live-code-block path="${path || ''}">`
          }
          return '</live-code-block>'
        }
      })
      md.use(Container, 'component-api', {
        render: (
          tokens: Array<Record<string, any>>,
          idx: number,
          _options: unknown,
          env: { path: string; includes: string[] }
        ) => {
          return tokens[idx].info.includes('component-api') ? renderComponentApiOfPage(env) : ''
        }
      })
    }
  },
  rewrites: {
    'components/:name/:slug*': 'components/:slug*'
  }
})
