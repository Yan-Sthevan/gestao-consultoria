import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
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
        <Link to={`/diagnosticos/${diagnostic.id}/radar${search}`} className={secondaryButton}>
          Ver o Radar
        </Link>
      </div>
      <ul className="flex flex-col gap-3">
        {measurements.map((m) => (
          <li key={m.id} className="rounded-2xl border border-line bg-white p-4">
            <Link to={`/diagnosticos/${diagnostic.id}/radar?medicao=${m.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-3">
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
  const missing = measurement.respostas.filter((q) => !q.resposta).length;

  return (
    <>
      <button type="button" className={`${primaryButton} mt-4`} disabled={saving} onClick={() => dialog.current?.showModal()}>
        {saving ? 'Salvando respostas…' : 'Concluir medição'}
      </button>
      <ConfirmDialog
        ref={dialog}
        title="Concluir medição?"
        action="Concluir"
        busyLabel="Concluindo…"
        onConfirm={async () => {
          await finishMeasurement(measurement.id);
          reload();
        }}
      >
        {missing > 0 && <p className="font-medium">{missing === 1 ? 'Falta responder 1 pergunta.' : `Faltam responder ${missing} perguntas.`}</p>}
        <p>Depois de concluída, ela não pode ser alterada nem reaberta.</p>
      </ConfirmDialog>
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
