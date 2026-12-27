import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LevelBadge, LinkRow, LoadError, Loading, panel, primaryButton } from '../components/ui';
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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 md:mb-6">
        <h1 className="font-serif text-3xl md:text-4xl">Empresas</h1>
        <Link to="/diagnosticos/novo" className={`${primaryButton} gap-1.5 pl-4`}>
          <Plus size={18} aria-hidden="true" />
          Novo diagnóstico
        </Link>
      </div>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError message={state.message} retry={retry} />}
      {state.status === 'ready' && !companies.length && (
        <p className="rounded-2xl border border-line bg-white p-8 text-center text-muted">Nenhum diagnóstico ainda.</p>
      )}
      {companies.length > 0 && (
        <ul className={`divide-y divide-line overflow-hidden ${panel}`}>
          {companies.map((c) => (
            <li key={c.id}>
              <CompanyRow company={c} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function CompanyRow({ company }: { company: Company }) {
  const last = company.diagnostics[0];
  // O último pode ainda não ter nota: nesse caso, vale a do anterior, com a data dela.
  const graded = evolution(company).at(-1);
  const grade = graded ? overallOf(graded) : null;
  return (
    <LinkRow
      to={`/empresas/${encodeURIComponent(company.id)}`}
      end={
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className={grade === null ? 'text-sm text-muted' : 'font-serif text-2xl leading-tight'}>{formatGrade(grade)}</span>
          {graded && graded !== last && <span className="text-xs text-muted">em {formatDate(graded.data)}</span>}
        </span>
      }
    >
      <span className="block font-serif text-xl leading-tight wrap-anywhere">{company.name}</span>
      <span className="mt-1 block text-sm text-muted">{plural(company.diagnostics.length, 'diagnóstico', 'diagnósticos')}</span>
      <span className="block text-sm text-muted">Último em {formatDate(last.data)}</span>
      {grade !== null && (
        <span className="mt-2 flex">
          <LevelBadge grade={grade} />
        </span>
      )}
    </LinkRow>
  );
}
