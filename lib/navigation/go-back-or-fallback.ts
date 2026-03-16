import type { Href, Router } from 'expo-router';

type BackRouter = Pick<Router, 'back' | 'replace' | 'canGoBack'>;

export function goBackOrFallback(router: BackRouter, fallbackHref?: Href) {
  const canGoBack = typeof router.canGoBack === 'function' ? router.canGoBack() : false;

  if (canGoBack) {
    router.back();
    return;
  }

  if (fallbackHref) {
    router.replace(fallbackHref);
    return;
  }

  router.back();
}
