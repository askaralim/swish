import type { useRouter } from 'expo-router';

type Router = ReturnType<typeof useRouter>;

type ReplaceHref = Parameters<Router['replace']>[0];

export function goBackOrReplace(router: Router, fallback: ReplaceHref) {
  if (router.canGoBack()) {
    router.back();
    return;
  }

  router.replace(fallback);
}
