import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '../lib/errors';
import { addNotice } from '../lib/notices';
import { ErrorText, field } from './ui';

interface Props<T extends string> {
  label: string;
  options: Record<T, string>;
  value: T;
  /** Identifica o item no aviso, se a tela for fechada antes de uma falha. */
  subject: string;
  save: (value: T) => Promise<void>;
}

/** Muda o status na hora. Se falhar, volta ao anterior e avisa. */
export function StatusSelect<T extends string>({ label, options, value, subject, save }: Props<T>) {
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

  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-3">
        <span className="shrink-0 font-medium">{label}</span>
        <select className={field} value={pending ?? value} disabled={pending !== null} onChange={(e) => change(e.target.value as T)}>
          {(Object.entries(options) as [T, string][]).map(([id, text]) => (
            <option key={id} value={id}>
              {text}
            </option>
          ))}
        </select>
      </label>
      {error && <ErrorText>Status não salvo. {error}</ErrorText>}
    </div>
  );
}
