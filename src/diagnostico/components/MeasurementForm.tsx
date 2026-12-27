import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { today } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { createMeasurement } from '../lib/measurements';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ErrorText, field, primaryButton } from './ui';

export function MeasurementForm() {
  const { diagnostic, measurements, reload } = useDiagnostic();
  const navigate = useNavigate();
  const [name, setName] = useState(measurements.length ? '90 dias' : 'Inicial');
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) return setError('Dê um nome para a medição.');
    setBusy(true);
    setError('');
    try {
      const id = await createMeasurement({ diagnostico_id: diagnostic.id, nome: name.trim(), data: date });
      navigate(`/diagnosticos/${diagnostic.id}/radar?medicao=${id}`);
      reload();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4" onSubmit={submit}>
      <h2 className="font-serif text-2xl">Nova medição</h2>
      <label className="flex flex-col gap-1.5 font-medium">
        Nome
        <input className={`${field} font-normal`} required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5 font-medium">
        Data
        <input className={`${field} font-normal`} type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      {error && <ErrorText>{error}</ErrorText>}
      <button className={primaryButton} disabled={busy}>
        {busy ? 'Criando…' : 'Iniciar medição'}
      </button>
    </form>
  );
}
