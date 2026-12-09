export const routeNames = {
  login: 'login',
  logout: 'logout',
  oidcCallback: 'oidcCallback',
  resolvePrivateLink: 'resolvePrivateLink',
  resolvePublicLink: 'resolvePublicLink',
  resolvePublicOcmLink: 'resolvePublicOcmLink',
  resolveGuestLink: 'resolveGuestLink',
  renewGuestLink: 'renewGuestLink',
  accessDenied: 'accessDenied',
  account: 'account',
  notFound: 'notFound'
}

/** Routes that only redirect on to somewhere else. */
export const redirectOnlyRouteNames: string[] = [
  routeNames.oidcCallback,
  routeNames.resolvePrivateLink,
  routeNames.resolvePublicLink,
  routeNames.resolvePublicOcmLink,
  routeNames.resolveGuestLink,
  routeNames.renewGuestLink
]
