import { Link } from 'react-router-dom';
import { LoadError, Loading, primaryButton, StatusBadge } from '../components/ui';
import { formatDate } from '../lib/dates';
import { listDiagnostics, TYPES } from '../lib/diagnostics';
import { formatGrade } from '../lib/radar';
import { useLoad } from '../lib/useLoad';

export function DiagnosticList() {
  const { state, retry } = useLoad(listDiagnostics);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-4xl">Diagnósticos</h1>
        <Link to="/diagnosticos/novo" className={primaryButton}>
          Novo diagnóstico
        </Link>
      </div>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError message={state.message} retry={retry} />}
      {state.status === 'ready' && state.data.length === 0 && (
        <p className="rounded-2xl border border-line bg-white p-8 text-center text-muted">Nenhum diagnóstico ainda.</p>
      )}
      {state.status === 'ready' && state.data.length > 0 && (
        <ul className="flex flex-col gap-3">
          {state.data.map((d) => (
            <li key={d.id}>
              <Link to={`/diagnosticos/${d.id}`} className="block rounded-2xl border border-line bg-white p-4 hover:border-field">
                <span className="block font-serif text-xl wrap-anywhere">{d.clientName}</span>
                <span className="block text-muted">
                  {TYPES[d.tipo].label} · {formatDate(d.data)}
                </span>
                <span className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge status={d.situacao} />
                  {d.grade === null ? (
                    <span className="text-muted">Sem nota</span>
                  ) : (
                    <span>
                      Nota <span className="font-serif text-2xl">{formatGrade(d.grade)}</span>
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
