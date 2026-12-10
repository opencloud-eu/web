import { hashString } from './colors'

/**
 * Number of tag colors OcTag defines as `--oc-tag-color-<index>` css vars
 */
export const tagColorCount = 12

/**
 * Maps a tag name to a stable tag color index
 * @param {string} tag: The tag name
 * @return {number} The index
 **/
export function getTagColorIndex(tag: string): number {
  return hashString(tag) % tagColorCount
}

/**
 * The css vars of the tag color with the given index: its fill and the text color for it
 * @param {number} index: The tag color index, see `getTagColorIndex`
 * @return {object|null} The css values, null for an index that names no color
 **/
export function getTagColorVars(index: number): { fill: string; text: string } | null {
  if (!Number.isInteger(index) || index < 0 || index >= tagColorCount) {
    return null
  }
  return { fill: `var(--oc-tag-color-${index})`, text: 'var(--oc-tag-color-text)' }
}
