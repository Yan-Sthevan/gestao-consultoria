import { useState, type FormEvent, type ReactNode } from 'react';
import { errorMessage } from '../lib/errors';
import type { Finding, FindingFields } from '../lib/findings';
import { moneyInput, parseMoney } from '../lib/money';
import { AREA_IDS, AREAS, type Area } from '../lib/radar';
import { useUnsavedWarning } from '../lib/useUnsavedWarning';
import { ErrorText, field, primaryButton, secondaryButton } from './ui';

interface Props {
  finding?: Finding;
  initialArea?: Area;
  /** Impede salvar e explica o motivo. */
  blocked?: string;
  saveLabel: string;
  onSave: (fields: FindingFields) => Promise<void>;
  onCancel: () => void;
  /** Evidências, na criação. */
  children?: ReactNode;
}

export function FindingForm({ finding, initialArea, blocked, saveLabel, onSave, onCancel, children }: Props) {
  const [title, setTitle] = useState(finding?.titulo ?? '');
  const [area, setArea] = useState<Area | ''>(finding?.area ?? initialArea ?? '');
  const [cause, setCause] = useState(finding?.causa ?? '');
  const [cost, setCost] = useState(moneyInput(finding?.custo_mensal ?? null));
  const [impact, setImpact] = useState(finding?.impacto ?? 0);
  const [effort, setEffort] = useState(finding?.esforco ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useUnsavedWarning(busy || title !== (finding?.titulo ?? '') || cause !== (finding?.causa ?? ''));

  const causeRequired = !!finding?.acoes.length;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !area) return;
    if (!title.trim()) return setError('Escreva o título do problema.');
    if (causeRequired && !cause.trim()) return setError('Este problema tem ações. A causa não pode ficar em branco.');
    const custo_mensal = parseMoney(cost);
    if (custo_mensal === undefined) return setError('Confira o custo mensal. Exemplo: 1.500,00.');
    if (blocked) return setError(blocked);
    setBusy(true);
    setError('');
    try {
      await onSave({ titulo: title.trim(), area, causa: cause.trim() || null, custo_mensal, impacto: impact, esforco: effort });
    } catch (err) {
      setError(`Nada foi perdido: confira e salve de novo. ${errorMessage(err)}`);
      setBusy(false);
    }
  };

  return (
    <form className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-4" onSubmit={submit}>
      <label className="flex flex-col gap-1.5 font-medium">
        Título
        <input className={`${field} font-normal`} required maxLength={200} autoComplete="off" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 font-medium">
        Área
        <select className={`${field} font-normal`} required value={area} onChange={(e) => setArea(e.target.value as Area)}>
          <option value="">Escolha a área</option>
          {AREA_IDS.map((a) => (
            <option key={a} value={a}>
              {AREAS[a]}
            </option>
          ))}
        </select>
      </label>
      <Scale name="impacto" label="Impacto" hint="1 é baixo, 5 é alto" value={impact} onChange={setImpact} />
      <Scale name="esforco" label="Esforço para resolver" hint="1 é baixo, 5 é alto" value={effort} onChange={setEffort} />
      <label className="flex flex-col gap-1.5 font-medium">
        <span>Causa principal {!causeRequired && <span className="text-sm font-normal text-muted">Pode ficar para depois</span>}</span>
        <textarea className={`${field} py-2.5 font-normal`} rows={2} maxLength={2000} required={causeRequired} value={cause} onChange={(e) => setCause(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 font-medium">
        <span>
          Custo mensal do problema <span className="text-sm font-normal text-muted">Opcional, em R$</span>
        </span>
        <input className={`${field} font-normal`} inputMode="decimal" autoComplete="off" value={cost} onChange={(e) => setCost(e.target.value)} />
      </label>
      {children}
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap gap-3">
        <button className={primaryButton} disabled={busy}>
          {busy ? 'Salvando…' : saveLabel}
        </button>
        <button type="button" className={secondaryButton} disabled={busy} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

const Scale = ({ name, label, hint, value, onChange }: { name: string; label: string; hint: string; value: number; onChange: (value: number) => void }) => (
  <fieldset>
    <legend className="mb-1.5 font-medium">
      {label} <span className="text-sm font-normal text-muted">{hint}</span>
    </legend>
    <div className="grid grid-cols-5 gap-2">
      {[1, 2, 3, 4, 5].map((n) => (
        <label
          key={n}
          className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-field bg-white font-medium has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
        >
          <input type="radio" name={name} required className="absolute inset-0 cursor-pointer opacity-0" checked={value === n} onChange={() => onChange(n)} />
          {n}
        </label>
      ))}
    </div>
  </fieldset>
);
