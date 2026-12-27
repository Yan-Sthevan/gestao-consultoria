import { useSyncExternalStore } from 'react';

/* Avisos que precisam aparecer mesmo depois de sair da tela que os causou. */

let notices: string[] = [];
const listeners = new Set<() => void>();

function set(next: string[]) {
  notices = next;
  listeners.forEach((notify) => notify());
}

export const addNotice = (message: string) => {
  if (!notices.includes(message)) set([...notices, message]);
};
export const dismissNotice = (message: string) => set(notices.filter((n) => n !== message));

export const useNotices = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => notices,
  );
