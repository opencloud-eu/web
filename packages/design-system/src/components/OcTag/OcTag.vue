<template>
  <component
    :is="type"
    class="oc-tag inline-flex items-center border gap-1"
    :class="[
      ...appearanceClasses,
      {
        // rounded
        'rounded-full': rounded,
        'px-2': rounded && size !== 'xsmall',
        'rounded-lg': !rounded,
        // size
        'px-1.5 py-0 text-xs/4 min-h-4': size === 'xsmall',
        'p-1 text-xs': size === 'small',
        'py-1 px-2 text-sm min-h-6': size === 'medium',
        'py-2 px-4 text-lg min-h-8': size === 'large',
        // links and buttons react to hover like outline and filled buttons
        'ease-in-out duration-200 transition-[color,background-color,filter] [&_svg]:ease-in-out [&_svg]:duration-200 [&_svg]:transition-colors':
          isInteractive,
        'hover:bg-role-surface-container hover:text-role-on-surface':
          isInteractive && appearance === 'outline' && !colorStyle,
        'hover:brightness-85': isInteractive && (appearance === 'filled' || colorStyle),
        // nested links, buttons and icons must take the text color of the fill, also on hover
        'border-transparent [&_a]:!text-inherit [&_.oc-button]:!text-inherit [&_.oc-button:hover]:!bg-current/20 [&_svg]:!fill-current':
          colorStyle
      }
    ]"
    :style="colorStyle"
    :to="to"
    @click="onClick"
  >
    <!-- @slot Content of the tag -->
    <slot />
  </component>
</template>

<script setup lang="ts">
import { computed, unref } from 'vue'
import { RouteLocationRaw } from 'vue-router'
import { getTagColorVars } from '../../helpers'

export interface Props {
  /**
   * @docs The type of the tag element.
   * @default span
   */
  type?: 'span' | 'button' | 'router-link' | 'a' | 'nuxt-link'
  /**
   * @docs The route to navigate to if the `type` is set to `router-link`.
   */
  to?: string | RouteLocationRaw
  /**
   * @docs The size of the tag.
   * @default medium
   */
  size?: 'xsmall' | 'small' | 'medium' | 'large'
  /**
   * @docs Determines if the tag should be rounded.
   * @default false
   */
  rounded?: boolean
  /**
   * @docs The color of the tag.
   * @default secondary
   */
  color?: 'primary' | 'secondary' | 'tertiary'
  /**
   * @docs The appearance of the button.
   * @default outline
   */
  appearance?: 'outline' | 'filled'
  /**
   * @docs Index of a tag color to fill the tag with, see `getTagColorIndex`. Takes precedence over `color` and `appearance`. A negative value means no tag color.
   * @default -1
   */
  colorIndex?: number
}

export interface Emits {
  /**
   * @docs Emitted when the tag has been clicked.
   */
  (e: 'click', event: MouseEvent): void
}

export interface Slots {
  /**
   * @docs Content of the tag.
   */
  default?: () => unknown
}

const {
  type = 'span',
  to = '',
  size = 'medium',
  rounded = false,
  color = 'secondary',
  appearance = 'outline',
  colorIndex = -1
} = defineProps<Props>()

const emit = defineEmits<Emits>()
defineSlots<Slots>()

const isInteractive = computed(() => type !== 'span')

const colorStyle = computed(() => {
  const vars = getTagColorVars(colorIndex)
  if (!vars) {
    return undefined
  }
  return { backgroundColor: vars.fill, color: vars.text }
})

const appearanceClasses = computed(() => {
  const classes: string[] = []

  if (unref(colorStyle)) {
    return classes
  }

  if (appearance === 'outline') {
    classes.push('bg-role-surface')
    switch (color) {
      case 'primary':
        classes.push('text-role-primary', 'border-role-primary')
        break
      case 'secondary':
        classes.push('text-role-secondary', 'border-role-secondary')
        break
      case 'tertiary':
        classes.push('text-role-tertiary', 'border-role-tertiary')
        break
    }
    return classes
  }

  switch (color) {
    case 'primary':
      classes.push('bg-role-primary', 'text-role-on-primary', 'border-role-primary')
      break
    case 'secondary':
      classes.push('bg-role-secondary', 'text-role-on-secondary', 'border-role-secondary')
      break
    case 'tertiary':
      classes.push('bg-role-tertiary', 'text-role-on-tertiary', 'border-role-tertiary')
      break
  }
  return classes
})

function onClick(event: MouseEvent) {
  emit('click', event)
}
</script>

<style>
/* tag fills, spread evenly over the hue circle. Global, so other elements can use them for a tag, too */
:root {
  --oc-tag-color-text: #ffffff;
  --oc-tag-color-0: oklch(0.5 0.13 25);
  --oc-tag-color-1: oklch(0.5 0.13 55);
  --oc-tag-color-2: oklch(0.5 0.13 85);
  --oc-tag-color-3: oklch(0.5 0.13 115);
  --oc-tag-color-4: oklch(0.5 0.13 145);
  --oc-tag-color-5: oklch(0.5 0.13 175);
  --oc-tag-color-6: oklch(0.5 0.13 205);
  --oc-tag-color-7: oklch(0.5 0.13 235);
  --oc-tag-color-8: oklch(0.5 0.13 265);
  --oc-tag-color-9: oklch(0.5 0.13 295);
  --oc-tag-color-10: oklch(0.5 0.13 325);
  --oc-tag-color-11: oklch(0.5 0.13 355);
}

[data-color-scheme='dark'] {
  --oc-tag-color-text: #191c1d;
  --oc-tag-color-0: oklch(0.82 0.08 25);
  --oc-tag-color-1: oklch(0.82 0.08 55);
  --oc-tag-color-2: oklch(0.82 0.08 85);
  --oc-tag-color-3: oklch(0.82 0.08 115);
  --oc-tag-color-4: oklch(0.82 0.08 145);
  --oc-tag-color-5: oklch(0.82 0.08 175);
  --oc-tag-color-6: oklch(0.82 0.08 205);
  --oc-tag-color-7: oklch(0.82 0.08 235);
  --oc-tag-color-8: oklch(0.82 0.08 265);
  --oc-tag-color-9: oklch(0.82 0.08 295);
  --oc-tag-color-10: oklch(0.82 0.08 325);
  --oc-tag-color-11: oklch(0.82 0.08 355);
}
</style>
