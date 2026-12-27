import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ErrorText, field, LoadError, Loading, panel, primaryButton, secondaryButton } from '../components/ui';
import { listClients, type Client } from '../lib/clients';
import { suggestName } from '../lib/companies';
import { today } from '../lib/dates';
import { createDiagnostic, TYPES, type DiagnosticType } from '../lib/diagnostics';
import { errorMessage } from '../lib/errors';
import { startRadar } from '../lib/measurements';
import { useLoad } from '../lib/useLoad';

export function NewDiagnostic() {
  const { state, retry } = useLoad(listClients);
  return (
    <>
      <h1 className="mb-4 font-serif text-3xl md:mb-6 md:text-4xl">Novo diagnóstico</h1>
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
  const [params] = useSearchParams();
  // Fixo durante a vida do formulário: repetir o envio não duplica.
  const [id] = useState(() => crypto.randomUUID());
  const [clientId, setClientId] = useState(() => clients.find((c) => c.id === params.get('empresa'))?.id ?? '');
  // Até ser editado, o nome acompanha a data.
  const [typedName, setName] = useState<string | null>(null);
  const [type, setType] = useState<DiagnosticType | ''>('');
  const [date, setDate] = useState(today);
  const name = typedName ?? suggestName(date);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!type || busy) return;
    if (!name.trim()) return setError('Dê um nome para o diagnóstico.');
    setBusy(true);
    setError('');
    try {
      await createDiagnostic({ id, cliente_id: clientId, tipo: type, data: date });
      await startRadar(id, name.trim(), date);
      navigate(`/diagnosticos/${id}/radar`, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className={`flex max-w-2xl flex-col gap-5 p-4 md:p-6 ${panel}`} onSubmit={submit}>
      <label className="flex flex-col gap-1.5 font-medium">
        Empresa
        <select className={`${field} font-normal`} required value={clientId} onChange={(e) => setClientId(e.target.value)}>
          <option value="">Escolha a empresa</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 font-medium">
        Nome
        <input className={`${field} font-normal`} required maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-medium">Tipo</legend>
        <div className="divide-y divide-line overflow-hidden rounded-xl border border-field">
          {(Object.keys(TYPES) as DiagnosticType[]).map((t) => (
            <label key={t} className="flex min-h-11 items-center gap-3 px-4 py-3 has-checked:bg-accent/8">
              <input type="radio" name="type" required className="size-5 shrink-0 accent-accent" checked={type === t} onChange={() => setType(t)} />
              <span>
                <span className="block font-medium">{TYPES[t].label}</span>
                <span className="block text-sm text-muted">{TYPES[t].hint}</span>
              </span>
            </label>
          ))}
        </div>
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
        <Link to={params.get('empresa') ? `/empresas/${encodeURIComponent(params.get('empresa')!)}` : '/'} className={secondaryButton}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
