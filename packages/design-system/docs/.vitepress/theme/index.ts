import './tailwind.css'
import DefaultTheme from 'vitepress/theme-without-fonts'
import './../../../src/styles/layers.css'
import { createGettext } from 'vue3-gettext'
import { createPinia } from 'pinia'
import * as components from './../../../src/components'
import * as directives from './../../../src/directives'
import './custom.css'
import LiveCodeBlock from '../components/LiveCodeBlock.vue'
import ComponentApi from '../components/ComponentApi.vue'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    const gettext = createGettext()
    const pinia = createPinia()
    app.use(gettext)
    app.use(pinia)

    app.component('LiveCodeBlock', LiveCodeBlock)
    app.component('ComponentApi', ComponentApi)
    Object.entries(components).forEach(([name, c]) => app.component(name, c))
    Object.values(directives).forEach((d) => app.directive(d.name, d))
  }
}
