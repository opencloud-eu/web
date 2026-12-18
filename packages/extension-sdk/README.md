# OpenCloud extension-sdk

[![Matrix](https://img.shields.io/matrix/opencloud%3Amatrix.org?logo=matrix)](https://app.element.io/#/room/#opencloud:matrix.org)

This package provides a default vite config that can be used when developing applications and extensions for the OpenCloud Web ecosystem.

## Installation

Depending on your package manager, run one of the following commands:

```
$ npm install @opencloud-eu/extension-sdk --save-dev

$ pnpm add -D @opencloud-eu/extension-sdk

$ yarn add @opencloud-eu/extension-sdk --dev
```

## Usage

You can use the OpenCloud vite config via the `defineConfig` method provided by this package. The following example showcases what your `vite.config.ts` file could look like:

```ts
import { defineConfig } from '@opencloud-eu/extension-sdk'

export default defineConfig({
  name: 'your-app'
})
```

### Tailwind CSS

The extension-sdk comes with a preconfigured Tailwind CSS setup for extension development. To use it, simply import the provided CSS file in your main application file. Note that Tailwind classes need to be prefixed via `ext:` in extensions to avoid style conflicts.

```ts
import '@opencloud-eu/extension-sdk/tailwind.css'
```

### Translations

Put the translations of your extension into `l10n/translations.json`, with one object of messages per language. Import them via the virtual module `virtual:l10n` and return them from your application's setup. Web then only loads the messages of the current language:

```ts
import translations from 'virtual:l10n'

export default defineWebApplication({
  setup() {
    return {
      appInfo,
      translations
    }
  }
})
```

To type the virtual module, reference the types of the extension-sdk, e.g. in a `.d.ts` file of your extension:

```ts
/// <reference types="@opencloud-eu/extension-sdk/l10n" />
```

### Lazy loading

Web loads the entry of every enabled extension before it shows anything. Keep the entry small: it should only register your app (app info, routes, extensions) and load everything else once it is used.

- **Route components:** use `() => import('./views/MyView.vue')`. For an app view wrapped in `AppWrapperRoute`, load the view in the route component:

  ```ts
  component: async () => {
    const App = (await import('./App.vue')).default
    return AppWrapperRoute(App, { applicationId })
  }
  ```

- **Components of extensions**, e.g. sidebar panels or folder views: define them with `defineAsyncComponent` outside of `setup`, so they load only once:

  ```ts
  const MyPanel = defineAsyncComponent({
    loader: () => import('./components/MyPanel.vue'),
    loadingComponent: AppLoadingSpinner,
    delay: 200
  })
  ```

- **Heavy libraries:** import them with `await import()` where they are used, e.g. in the handler of an action.

Web shows its loading indicator while a lazy route component is loaded. Modal content is better imported in the handler that opens the modal, because the modal can't reach a component that isn't loaded yet.
