import { useSyncExternalStore } from 'react';

const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 52rem)');

function subscribe(update: () => void) {
  if (!mobile) return () => {};
  mobile.addEventListener('change', update);
  return () => mobile.removeEventListener('change', update);
}

export function useMobile() {
  return useSyncExternalStore(subscribe, () => mobile && mobile.matches, () => false);
}
