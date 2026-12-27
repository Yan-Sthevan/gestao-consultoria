import { useStatusSave } from '../lib/useStatusSave';
import { ErrorText, field } from './ui';

interface Props<T extends string> {
  label: string;
  options: Record<T, string>;
  value: T;
  /** Identifica o item no aviso, se a tela for fechada antes de uma falha. */
  subject: string;
  save: (value: T) => Promise<void>;
}

export function StatusSelect<T extends string>({ label, options, value, subject, save }: Props<T>) {
  const { pending, error, change } = useStatusSave(subject, save);
  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center gap-3">
        <span className="shrink-0 font-medium">{label}</span>
        <select className={`${field} max-w-xs`} value={pending ?? value} disabled={pending !== null} onChange={(e) => change(e.target.value as T)}>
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
