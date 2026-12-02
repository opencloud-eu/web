import { useGettext } from 'vue3-gettext'

type Gettext = ReturnType<typeof useGettext>['$gettext']

// app registry descriptions are untranslated, so known types get their own
export function getMimeTypeDescription(
  mimeType: string,
  $gettext: Gettext
): (() => string) | undefined {
  const descriptions: Record<string, () => string> = {
    'application/vnd.oasis.opendocument.text': () => $gettext('Format for print'),
    'application/vnd.oasis.opendocument.spreadsheet': () => $gettext('Calculate and plan'),
    'application/vnd.oasis.opendocument.presentation': () => $gettext('Present ideas'),
    'application/vnd.oasis.opendocument.graphics': () => $gettext('OpenDocument drawing'),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': () =>
      $gettext('Format for print'),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.form': () =>
      $gettext('Fillable form'),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': () =>
      $gettext('Calculate and plan'),
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': () =>
      $gettext('Present ideas'),
    'application/vnd.jupyter': () => $gettext('Analyze data'),
    'text/markdown': () => $gettext('Formatted plain text')
  }
  return descriptions[mimeType]
}
