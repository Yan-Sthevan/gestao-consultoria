import { Link } from 'react-router-dom';
import { LevelBadge, LoadError, Loading, primaryButton } from '../components/ui';
import { evolution, groupByCompany, overallOf, type Company } from '../lib/companies';
import { formatDate } from '../lib/dates';
import { listDiagnostics } from '../lib/diagnostics';
import { plural } from '../lib/findings';
import { formatGrade } from '../lib/radar';
import { useLoad } from '../lib/useLoad';

export function CompanyList() {
  const { state, retry } = useLoad(listDiagnostics);
  const companies = state.status === 'ready' ? groupByCompany(state.data) : [];
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-4xl">Empresas</h1>
        <Link to="/diagnosticos/novo" className={primaryButton}>
          Novo diagnóstico
        </Link>
      </div>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError message={state.message} retry={retry} />}
      {state.status === 'ready' && !companies.length && (
        <p className="rounded-2xl border border-line bg-white p-8 text-center text-muted">Nenhum diagnóstico ainda.</p>
      )}
      <ul className="flex flex-col gap-3">
        {companies.map((c) => (
          <li key={c.id}>
            <CompanyCard company={c} />
          </li>
        ))}
      </ul>
      <Link to="/copias" className="mt-6 inline-flex min-h-11 items-center text-accent-ink underline">
        Cópias de segurança
      </Link>
    </>
  );
}

function CompanyCard({ company }: { company: Company }) {
  const last = company.diagnostics[0];
  // O último pode ainda não ter nota: nesse caso, vale a do anterior, com a data dela.
  const graded = evolution(company).at(-1);
  const grade = graded ? overallOf(graded) : null;
  return (
    <Link to={`/empresas/${encodeURIComponent(company.id)}`} className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-white p-4 hover:border-field">
      <span className="min-w-0">
        <span className="block font-serif text-xl wrap-anywhere">{company.name}</span>
        <span className="block text-muted">{plural(company.diagnostics.length, 'diagnóstico', 'diagnósticos')}</span>
        <span className="block text-sm text-muted">Último em {formatDate(last.data)}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className={grade === null ? 'text-muted' : 'font-serif text-3xl'}>{formatGrade(grade)}</span>
        <LevelBadge grade={grade} />
        {graded && graded !== last && <span className="text-xs text-muted">em {formatDate(graded.data)}</span>}
      </span>
    </Link>
  );
}
