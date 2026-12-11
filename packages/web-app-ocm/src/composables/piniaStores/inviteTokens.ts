import { defineStore } from 'pinia'
import { ref, unref } from 'vue'

export type InviteToken = {
  id: string
  token: string
  link?: string
  expiration?: Date
  expirationSeconds?: number
  description?: string
}

export const useInviteTokensStore = defineStore('ocmInviteTokens', () => {
  const tokens = ref<InviteToken[]>([])

  function setTokens(data: InviteToken[]) {
    tokens.value = data
  }

  function addToken(data: InviteToken) {
    unref(tokens).push(data)
  }

  // keeps tokens that are already known, e.g. generated while the list was loading
  function mergeTokens(data: InviteToken[]) {
    const knownIds = new Set(unref(tokens).map(({ id }) => id))
    unref(tokens).push(...data.filter(({ id }) => !knownIds.has(id)))
  }

  function isOwnToken(token: string) {
    return !!token && unref(tokens).some((t) => t.token === token)
  }

  return { tokens, setTokens, addToken, mergeTokens, isOwnToken }
})
