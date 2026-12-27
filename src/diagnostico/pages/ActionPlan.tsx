import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ActionCard } from '../components/ActionCard';
import { ErrorText, field, LoadError, Loading, secondaryButton } from '../components/ui';
import { ACTION_STATUSES, type ActionStatus } from '../lib/findings';
import { useDiagnostic } from './DiagnosticLayout';

export function ActionPlan() {
  const { diagnostic, actions, findingsError, reloadFindings } = useDiagnostic();
  const [filter, setFilter] = useState<ActionStatus | ''>('');
  useEffect(() => void reloadFindings(), [reloadFindings]);

  const all = actions ?? [];
  const shown = all.filter((a) => !filter || a.situacao === filter);

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-serif text-2xl">Plano de ação</h2>
      {!actions && !findingsError && <Loading />}
      {!actions && findingsError && <LoadError message={findingsError} retry={reloadFindings} />}
      {actions && findingsError && <ErrorText>A lista pode estar desatualizada. {findingsError}</ErrorText>}
      {actions && !all.length && (
        <div className="py-6 text-center">
          <p className="mb-4 text-muted">Nenhuma ação ainda. Crie a partir de uma resposta “Não” ou “Parcial” do Radar, ou de uma observação.</p>
          <Link to={`/diagnosticos/${diagnostic.id}/radar`} className={secondaryButton}>
            Ir para o Radar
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
            <ActionCard action={a} showOrigin />
          </li>
        ))}
      </ul>
    </div>
  );
}
