# web-test-helpers

[![Matrix](https://img.shields.io/matrix/opencloud%3Amatrix.org?logo=matrix)](https://app.element.io/#/room/#opencloud:matrix.org)

This packages provides utilities for unit testing within the OpenCloud app ecosystem.

## Installation

Depending on your package manager, run one of the following commands:

```
$ npm install @opencloud-eu/web-test-helpers --save-dev

$ pnpm add -D @opencloud-eu/web-test-helpers

$ yarn add @opencloud-eu/web-test-helpers --dev
```

Make sure that you have `vue`, `@vue/test-utils`, and `@opencloud-eu/web-pkg` as dev dependencies of your app since those are peer dependencies of this package.

## Generic components

Vue Test Utils find a generic component, but they don't know its props. `findGenericComponent` and `findAllGenericComponents` do, for the component itself and for a selector, e.g. of a stub. The type of the items of the component can be given:

```ts
import { findGenericComponent } from '@opencloud-eu/web-test-helpers'

findGenericComponent(wrapper, OcTree).props('expanded')
findGenericComponent(wrapper, OcTree<Folder>).props('data')
findGenericComponent<typeof OcTree<Folder>>(wrapper, 'oc-tree-stub').props('data')
```

To have both on the wrappers, install them in the setup file of the tests. The types of the methods come with that import:

```ts
import { installGenericComponentFinders } from '@opencloud-eu/web-test-helpers/setup'

installGenericComponentFinders()
```

```ts
wrapper.findGenericComponent(OcTree<Folder>).props('data')
wrapper.findAllGenericComponents(OcTree)
```
