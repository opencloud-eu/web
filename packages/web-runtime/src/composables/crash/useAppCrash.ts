import { readonly, ref } from 'vue'

export const crashCodes = Object.freeze({
  userContextInit: 'RUNTIME-USER-CONTEXT-INIT'
} as const)

export type CrashCode = (typeof crashCodes)[keyof typeof crashCodes]

// module scoped, the app crashes as a whole
const crashCode = ref<CrashCode>()

/**
 * Puts the app into a crashed state for errors it can't recover from,
 * which replaces the whole UI with an error screen.
 */
export function useAppCrash() {
  function crash(code: CrashCode) {
    crashCode.value = code
  }

  return {
    crashCode: readonly(crashCode),
    crash
  }
}
