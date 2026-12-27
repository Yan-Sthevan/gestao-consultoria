import { useCallback, useEffect, useState } from 'react';
import { errorMessage } from './errors';

type State<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T };

/** Carrega dados ao abrir a tela. `load` precisa ser estável (useCallback ou função de módulo). */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<State<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    load().then(
      (data) => active && setState({ status: 'ready', data }),
      (error) => active && setState({ status: 'error', message: errorMessage(error) }),
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  return { state, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}
