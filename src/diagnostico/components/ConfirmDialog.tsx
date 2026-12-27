import { useId, useState, type ReactNode, type RefObject } from 'react';
import { errorMessage } from '../lib/errors';
import { ErrorText, primaryButton, secondaryButton } from './ui';

interface Props {
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  action: string;
  busyLabel: string;
  /** Falta algo para confirmar. */
  disabled?: boolean;
  /** Se falhar, a janela continua aberta com o erro. */
  onConfirm: () => Promise<void>;
  children: ReactNode;
}

/** Abra com `ref.current?.showModal()`. */
export function ConfirmDialog({ ref, title, action, busyLabel, disabled, onConfirm, children }: Props) {
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  };

  return (
    <dialog ref={ref} aria-labelledby={titleId} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-6 backdrop:bg-black/50">
      <h3 id={titleId} className="mb-3 font-serif text-2xl">
        {title}
      </h3>
      <div className="mb-5 flex flex-col gap-3">
        {children}
        {error && <ErrorText>{error}</ErrorText>}
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={primaryButton} disabled={busy || disabled} onClick={confirm}>
          {busy ? busyLabel : action}
        </button>
        <button type="button" className={secondaryButton} disabled={busy} onClick={() => ref.current?.close()}>
          Voltar
        </button>
      </div>
    </dialog>
  );
}
