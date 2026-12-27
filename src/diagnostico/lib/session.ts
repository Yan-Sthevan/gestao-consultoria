import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';

/* Não usa o lib/store do gestão: ele baixaria orçamentos e valores, que esta página não acessa. */

type Status = 'loading' | 'signedOut' | 'signedIn';

let status: Status = 'loading';
const listeners = new Set<() => void>();

supabase.auth.onAuthStateChange((_event, session) => {
  const next = session ? 'signedIn' : 'signedOut';
  if (next === status) return;
  status = next;
  listeners.forEach((notify) => notify());
});

export const useSessionStatus = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => status,
  );
