import {
  ApplicationInformation,
  AppWrapperRoute,
  defineWebApplication
} from '@opencloud-eu/web-pkg'
import translations from 'virtual:l10n/web-app-preview'
import { useGettext } from 'vue3-gettext'
import { mimeTypes } from './mimeTypes'
import { canOpen } from './helpers/canOpen'
import { appId } from './utils'
import { extensionPoints } from './extensionPoints'

export default defineWebApplication({
  setup() {
    const { $gettext } = useGettext()

    const routes = [
      {
        path: '/:driveAliasAndItem(.*)?',
        component: async () => {
          const App = (await import('./App.vue')).default
          return AppWrapperRoute(App, {
            applicationId: appId,
            urlForResourceOptions: {
              disposition: 'inline'
            }
          })
        },
        name: 'media',
        meta: {
          authContext: 'hybrid',
          title: $gettext('Preview'),
          patchCleanPath: true
        }
      }
    ]

    const routeName = 'preview-media'

    const appInfo: ApplicationInformation = {
      name: $gettext('Preview'),
      id: appId,
      icon: 'eye',
      extensions: mimeTypes.map((mimeType) => ({
        mimeType,
        routeName,
        label: () => $gettext('Preview'),
        canOpen
      }))
    }

    return {
      appInfo,
      routes,
      translations,
      extensionPoints: extensionPoints()
    }
  }
})
