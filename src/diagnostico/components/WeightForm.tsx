import { useState, type FormEvent } from 'react';
import { errorMessage } from '../lib/errors';
import { saveWeight } from '../lib/measurements';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ErrorText, field, secondaryButton } from './ui';

export function WeightForm() {
  const { diagnostic, setWeight } = useDiagnostic();
  const current = String(Math.round(diagnostic.peso_consultor * 100));
  const [text, setText] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{1,3}$/.test(text) || Number(text) > 100) return setError('Use um número inteiro de 0 a 100.');
    setBusy(true);
    setError('');
    try {
      const weight = Number(text) / 100;
      await saveWeight(diagnostic.id, weight);
      setWeight(weight);
    } catch (err) {
      setError(errorMessage(err));
    }
    setBusy(false);
  };

  return (
    <form className="rounded-2xl border border-line bg-white p-4" onSubmit={submit}>
      <label className="font-medium" htmlFor="peso">
        Peso do consultor (%)
      </label>
      <p className="mb-3 text-sm text-muted">Quanto a sua nota pesa em cada área.</p>
      <div className="flex gap-2">
        <input id="peso" className={field} inputMode="numeric" autoComplete="off" value={text} onChange={(e) => setText(e.target.value.trim())} />
        <button className={secondaryButton} disabled={busy || text === current}>
          {busy ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
      {error && (
        <div className="mt-2">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </form>
  );
}
