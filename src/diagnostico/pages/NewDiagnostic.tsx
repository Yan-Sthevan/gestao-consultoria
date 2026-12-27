import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorText, field, LoadError, Loading, primaryButton, secondaryButton } from '../components/ui';
import { listClients, type Client } from '../lib/clients';
import { today } from '../lib/dates';
import { createDiagnostic, TYPES, type DiagnosticType } from '../lib/diagnostics';
import { errorMessage } from '../lib/errors';
import { useLoad } from '../lib/useLoad';

export function NewDiagnostic() {
  const { state, retry } = useLoad(listClients);
  return (
    <>
      <h1 className="mb-6 font-serif text-4xl">Novo diagnóstico</h1>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError message={state.message} retry={retry} />}
      {state.status === 'ready' &&
        (state.data.length ? (
          <DiagnosticForm clients={state.data} />
        ) : (
          <div className="rounded-2xl border border-line bg-white p-6 text-center">
            <p className="mb-4">Nenhum cliente encontrado. Cadastre o cliente na Gestão.</p>
            <Link to="/" className={secondaryButton}>
              Voltar
            </Link>
          </div>
        ))}
    </>
  );
}

function DiagnosticForm({ clients }: { clients: Client[] }) {
  const navigate = useNavigate();
  const [clientId, setClientId] = useState('');
  const [type, setType] = useState<DiagnosticType | ''>('');
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!type || busy) return;
    setBusy(true);
    setError('');
    try {
      const id = await createDiagnostic({ cliente_id: clientId, tipo: type, data: date });
      navigate(`/diagnosticos/${id}/radar`, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className="flex max-w-2xl flex-col gap-6" onSubmit={submit}>
      <label className="flex flex-col gap-1.5 font-medium">
        Cliente
        <select className={`${field} font-normal`} required value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="">Escolha o cliente</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-medium">Tipo</legend>
        {(Object.keys(TYPES) as DiagnosticType[]).map((t) => (
          <label key={t} className="flex min-h-11 items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 has-checked:border-accent">
            <input type="radio" name="type" required className="size-5 shrink-0 accent-accent" checked={type === t} onChange={() => setType(t)} />
            <span>
              <span className="block font-medium">{TYPES[t].label}</span>
              <span className="block text-sm text-muted">{TYPES[t].hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1.5 font-medium">
        Data
        <input className={`${field} font-normal`} type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap gap-3">
        <button className={primaryButton} disabled={busy}>
          {busy ? 'Criando…' : 'Criar diagnóstico'}
        </button>
        <Link to="/" className={secondaryButton}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
