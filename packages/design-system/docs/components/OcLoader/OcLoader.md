---
title: OcLoader component
next: false
prev: false
---

# OcLoader component

## Description

The `OcLoader` component can be used to give feedback about an ongoing process.

## Accessibility

An `aria-label` attribute should be provided to describe the loader's purpose for screen readers. The loader is exposed as an indeterminate `progressbar`, which gives the `aria-label` its meaning. The role does not announce the loader when it appears, so add a live region if the loading state must be announced.

## Examples

### Default

The most basic use case involves an `aria-label` property to describe the loader's purpose.

::: livecode

```html
<oc-loader aria-label="Loading content" />
```

:::

### Flat

The loader also comes in a flat version.

::: livecode

```html
<oc-loader aria-label="Loading content" :flat="true" />
```

:::

::: component-api
