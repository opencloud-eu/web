import {
  AppWrapperRoute,
  defineWebApplication,
  ApplicationInformation,
  Extension
} from '@opencloud-eu/web-pkg'
import translations from 'virtual:l10n/web-app-external'
import { useGettext } from 'vue3-gettext'
import { useAppProviderService } from '@opencloud-eu/web-pkg'
import { useApplicationReadyStore } from './piniaStores'
import { computed } from 'vue'
import { useActionExtensionCreateFromTemplate } from './extensions'
// Imported from its file, not the `./composables` index: that one would pull
// the Collabora integration of the editor view into this entry.
import { useCreateFileHandler } from './composables/createFileHandler'
import { getMimeTypeDescription } from './helpers'

// file types shown in the quick-create bar of the files app
const quickCreateExtensions = ['odt', 'odp']

export default defineWebApplication({
  setup(options) {
    const { $gettext } = useGettext()
    const appProviderService = useAppProviderService()
    const { createFileHandler } = useCreateFileHandler()

    if (!Object.hasOwn(options, 'appName')) {
      const appInfo: ApplicationInformation = {
        name: $gettext('External'),
        id: 'external'
      }
      const routes = [
        {
          // fallback route for old external-app URLs, in case someone made a bookmark. Can be removed with the next major release.
          name: 'apps',
          path: '/:driveAliasAndItem(.*)?',
          component: () => import('./Redirect.vue'),
          meta: {
            authContext: 'hybrid',
            title: $gettext('Redirecting to external app'),
            patchCleanPath: true
          }
        }
      ]
      return {
        appInfo,
        routes,
        ready: () => {
          const applicationReadyStore = useApplicationReadyStore()
          applicationReadyStore.setReady()
        }
      }
    }

    const { appName } = options
    const appId = `external-${appName.toLowerCase()}`
    const mimeTypes = appProviderService.getMimeTypesByAppName(appName)
    const appInfo: ApplicationInformation = {
      name: appName,
      id: appId,
      extensions: mimeTypes.map((mimeType) => {
        const provider = mimeType.app_providers.find((provider) => provider.name === appName)
        const description = getMimeTypeDescription(mimeType.mime_type, $gettext)
        return {
          extension: mimeType.ext,
          label: () => provider.name,
          ...(provider.icon && { icon: { src: provider.icon } }),
          name: provider.name,
          mimeType: mimeType.mime_type,
          secureView: provider.secure_view,
          routeName: `${appId}-apps`,
          hasPriority: mimeType.default_application === provider.name,
          ...(mimeType.allow_creation && {
            newFileMenu: {
              menuTitle: () => mimeType.name,
              ...(description && { description }),
              quickCreate: quickCreateExtensions.includes(mimeType.ext)
            }
          }),
          createFileHandler
        }
      })
    }

    const routes = [
      {
        name: 'apps',
        path: '/:driveAliasAndItem(.*)?',
        component: async () => {
          const App = (await import('./App.vue')).default
          return AppWrapperRoute(App, {
            applicationId: appInfo.id
          })
        },
        meta: {
          authContext: 'hybrid',
          title: appName,
          patchCleanPath: true
        }
      }
    ]

    const actionCreateFromTemplate = useActionExtensionCreateFromTemplate(appInfo)
    const extensions = computed<Extension[]>(() => {
      return [actionCreateFromTemplate]
    })

    return {
      appInfo,
      routes,
      translations,
      extensions
    }
  }
})
