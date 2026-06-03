import type { Href, Router } from 'expo-router';

type BackRouter = Pick<Router, 'back' | 'replace' | 'canGoBack'>;

export function goBackOrFallback(router: BackRouter, fallbackHref?: Href) {
  const canGoBack = typeof router.canGoBack === 'function' ? router.canGoBack() : false;

  if (canGoBack) {
    router.back();
    return;
  }

  // Never call router.back() without a navigation stack — it triggers
  // "GO_BACK was not handled" warnings. Fall back to a safe destination.
  router.replace(fallbackHref ?? ('/(tabs)/signatures' as Href));
}
