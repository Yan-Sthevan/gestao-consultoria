import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MeasurementForm } from '../components/MeasurementForm';
import { Badge, ErrorText, field, primaryButton, secondaryButton } from '../components/ui';
import { formatDate } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { finishMeasurement, measurementResult, saveWeight, type Measurement } from '../lib/measurements';
import { formatGrade } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

export function Measurements() {
  const { diagnostic, measurements, search } = useDiagnostic();
  const open = measurements.find((m) => m.situacao === 'em_andamento');
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Medições</h2>
        <Link to={`/diagnosticos/${diagnostic.id}${search}`} className={secondaryButton}>
          Ver o Radar
        </Link>
      </div>
      <ul className="flex flex-col gap-3">
        {measurements.map((m) => (
          <li key={m.id} className="rounded-2xl border border-line bg-white p-4">
            <Link to={`/diagnosticos/${diagnostic.id}?medicao=${m.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-3">
              <span>
                <span className="block font-medium underline wrap-anywhere">{m.nome}</span>
                <span className="block text-muted">{formatDate(m.data)}</span>
              </span>
              <span className="flex items-center gap-3">
                <Badge tone={m.situacao === 'concluida' ? 'ok' : 'warn'}>{m.situacao === 'concluida' ? 'Concluída' : 'Em andamento'}</Badge>
                <span className="font-serif text-xl">{formatGrade(measurementResult(m, diagnostic.peso_consultor).overall)}</span>
              </span>
            </Link>
            {m === open && <Finish measurement={m} />}
          </li>
        ))}
      </ul>
      {!open && <MeasurementForm />}
      <WeightForm />
    </div>
  );
}

function Finish({ measurement }: { measurement: Measurement }) {
  const { saving, reload } = useDiagnostic();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const missing = measurement.respostas.filter((q) => !q.resposta).length;

  const finish = async () => {
    setBusy(true);
    setError('');
    try {
      await finishMeasurement(measurement.id);
      reload();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={`${primaryButton} mt-4`} disabled={saving} onClick={() => dialog.current?.showModal()}>
        {saving ? 'Salvando respostas…' : 'Concluir medição'}
      </button>
      <dialog ref={dialog} aria-labelledby="concluir-titulo" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-6 backdrop:bg-black/50">
        <h3 id="concluir-titulo" className="mb-3 font-serif text-2xl">
          Concluir medição?
        </h3>
        {missing > 0 && (
          <p className="mb-3 font-medium">{missing === 1 ? 'Falta responder 1 pergunta.' : `Faltam responder ${missing} perguntas.`}</p>
        )}
        <p className="mb-5">Depois de concluída, ela não pode ser alterada nem reaberta.</p>
        {error && (
          <div className="mb-4">
            <ErrorText>{error}</ErrorText>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="button" className={primaryButton} disabled={busy} onClick={finish}>
            {busy ? 'Concluindo…' : 'Concluir'}
          </button>
          <button type="button" className={secondaryButton} disabled={busy} onClick={() => dialog.current?.close()}>
            Voltar
          </button>
        </div>
      </dialog>
    </>
  );
}

function WeightForm() {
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
      <p className="mb-3 text-sm text-muted">Não altera medições concluídas.</p>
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
