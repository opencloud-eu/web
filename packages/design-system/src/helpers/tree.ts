const INDENT_BASE_PX = 8
const INDENT_STEP_PX = 20
const DEEP_INDENT_STEP_PX = 8
const DEEP_INDENT_FROM_LEVEL = 4
// the content a row keeps visible: chevron (24px), gap (2px), icon (20px) and end padding (8px)
const ROW_CONTENT_RESERVE_PX = 54

/** the indentation of a tree level: 20px per level up to level 4, 8px per level beyond it */
export function getTreeIndentPx(level: number) {
  const shallowLevels = Math.min(level, DEEP_INDENT_FROM_LEVEL)
  const deepLevels = Math.max(level - DEEP_INDENT_FROM_LEVEL, 0)
  return shallowLevels * INDENT_STEP_PX + deepLevels * DEEP_INDENT_STEP_PX
}

/**
 * The inline start padding of a row of a tree level. Every level is deeper than its parent, only at
 * extreme depth it stops growing, so the chevron and the icon of a row never get cut off.
 */
export function getTreeIndent(level: number) {
  const indentPx = INDENT_BASE_PX + getTreeIndentPx(level)
  return `min(${indentPx}px, calc(100% - ${ROW_CONTENT_RESERVE_PX}px))`
}
