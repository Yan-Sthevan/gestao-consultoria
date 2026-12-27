import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ActionCard } from '../components/ActionCard';
import { ErrorText, field, LoadError, Loading, secondaryButton } from '../components/ui';
import { ACTION_STATUSES, sortActions, type ActionStatus } from '../lib/findings';
import { useDiagnostic } from './DiagnosticLayout';

export function ActionPlan() {
  const { diagnostic, findings, findingsError, reloadFindings, search } = useDiagnostic();
  const [filter, setFilter] = useState<ActionStatus | ''>('');
  useEffect(() => void reloadFindings(), [reloadFindings]);

  const base = `/diagnosticos/${diagnostic.id}/achados`;
  const all = sortActions(findings?.flatMap((f) => f.acoes) ?? []);
  const shown = all.filter((a) => !filter || a.situacao === filter);
  const origin = (findingId: string) => ({ title: findings!.find((f) => f.id === findingId)!.titulo, to: `${base}/${findingId}${search}` });

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-serif text-2xl">Plano de ação</h2>
      {!findings && !findingsError && <Loading />}
      {!findings && findingsError && <LoadError message={findingsError} retry={reloadFindings} />}
      {findings && findingsError && <ErrorText>A lista pode estar desatualizada. {findingsError}</ErrorText>}
      {findings && !all.length && (
        <div className="py-6 text-center">
          <p className="mb-4 text-muted">Nenhuma ação ainda. Crie a primeira dentro de um achado.</p>
          <Link to={base + search} className={secondaryButton}>
            Ver achados
          </Link>
        </div>
      )}
      {all.length > 0 && (
        <label className="flex items-center gap-3">
          <span className="shrink-0 font-medium">Mostrar</span>
          <select className={field} value={filter} onChange={(e) => setFilter(e.target.value as ActionStatus | '')}>
            <option value="">Todas ({all.length})</option>
            {(Object.entries(ACTION_STATUSES) as [ActionStatus, string][]).map(([value, label]) => (
              <option key={value} value={value}>
                {label} ({all.filter((a) => a.situacao === value).length})
              </option>
            ))}
          </select>
        </label>
      )}
      {all.length > 0 && !shown.length && <p className="py-6 text-center text-muted">Nenhuma ação com este status.</p>}
      <ul className="flex flex-col gap-3">
        {shown.map((a) => (
          <li key={a.id}>
            <ActionCard action={a} origin={origin(a.achado_id)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
