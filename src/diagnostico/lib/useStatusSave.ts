import { useEffect, useRef, useState } from 'react';
import { errorMessage } from './errors';
import { addNotice } from './notices';

/** Muda o status na hora. Se falhar, volta ao anterior e avisa. `subject` identifica o item se a tela já tiver sido fechada. */
export function useStatusSave<T extends string>(subject: string, save: (value: T) => Promise<void>) {
  const [pending, setPending] = useState<T | null>(null);
  const [error, setError] = useState('');
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => void (open.current = false);
  }, []);

  const change = async (next: T) => {
    setPending(next);
    setError('');
    try {
      await save(next);
    } catch (err) {
      if (open.current) setError(errorMessage(err));
      else addNotice(`${subject}: o status não foi salvo. ${errorMessage(err)}`);
    }
    setPending(null);
  };

  return { pending, error, change };
}
