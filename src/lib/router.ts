import { useSyncExternalStore } from 'react';

const ler = () => window.location.hash.replace(/^#\/?/, '').split('?')[0];

export function useRota(): string[] {
  const h = useSyncExternalStore(
    (f) => {
      window.addEventListener('hashchange', f);
      return () => window.removeEventListener('hashchange', f);
    },
    ler,
  );
  return h.split('/').filter(Boolean);
}

export function ir(caminho: string) {
  window.location.hash = '#/' + caminho.replace(/^\//, '');
}
