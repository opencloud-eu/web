// Types of the virtual module served by the l10n plugin of the extension-sdk.
// Reference them in your extension, e.g. in a .d.ts file:
//   /// <reference types="@opencloud-eu/extension-sdk/l10n" />
// The type mirrors ApplicationTranslationLoaders from web-pkg.
declare module 'virtual:l10n' {
  const loaders: Record<string, () => Promise<Record<string, string | string[]>>>
  export default loaders
}
