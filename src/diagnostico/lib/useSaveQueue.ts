import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from './errors';
import { addNotice } from './notices';

/**
 * Salva em segundo plano, uma gravação por vez e na ordem dos toques.
 * Cada campo tem uma chave. Se a última gravação dele falhar, `rollback` recebe
 * o último valor que o servidor confirmou. Se a tela já tiver sido fechada, o aviso
 * aparece no topo da página, com `label` dizendo de quem era.
 */
export function useSaveQueue(label: string) {
  const [pending, setPending] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const tail = useRef<Promise<void>>(Promise.resolve());
  const latest = useRef(new Map<string, number>());
  const confirmed = useRef(new Map<string, unknown>());
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => void (open.current = false);
  }, []);

  const save = useCallback(<T,>(key: string, previous: T, next: T, write: (value: T) => Promise<void>, rollback: (value: T) => void) => {
    if (!confirmed.current.has(key)) confirmed.current.set(key, previous);
    const turn = (latest.current.get(key) ?? 0) + 1;
    latest.current.set(key, turn);
    setErrors(({ [key]: _, ...rest }) => rest);
    setPending((n) => n + 1);
    tail.current = tail.current.then(async () => {
      try {
        await write(next);
        confirmed.current.set(key, next);
      } catch (error) {
        if (latest.current.get(key) === turn) {
          rollback(confirmed.current.get(key) as T);
          if (open.current) setErrors((e) => ({ ...e, [key]: errorMessage(error) }));
          else addNotice(`${label}: a última resposta não foi salva. ${errorMessage(error)}`);
        }
      } finally {
        setPending((n) => n - 1);
      }
    });
  }, [label]);

  // Fechar a página no meio de uma gravação pede confirmação.
  useEffect(() => {
    if (!pending) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);

  return { save, saving: pending > 0, errors };
}
