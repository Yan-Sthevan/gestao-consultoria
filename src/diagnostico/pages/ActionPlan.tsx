import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ActionRow } from '../components/ActionRow';
import { NewAction } from '../components/NewAction';
import { ErrorText, LoadError, Loading, PageTitle, panel, primaryButton } from '../components/ui';
import type { Action, ActionStatus } from '../lib/findings';
import { useDiagnostic } from './DiagnosticLayout';

const TABS: Record<ActionStatus, { label: string; empty: string }> = {
  a_fazer: { label: 'A fazer', empty: 'Nenhuma ação a fazer.' },
  em_andamento: { label: 'Em andamento', empty: 'Nenhuma ação em andamento.' },
  concluida: { label: 'Concluídas', empty: 'Nenhuma ação concluída.' },
};

/** `?acao=` abre a aba e os detalhes de uma ação. */
export function ActionPlan() {
  const { actions, findingsError, reloadFindings } = useDiagnostic();
  const [params] = useSearchParams();
  const target = params.get('acao') ?? '';
  useEffect(() => void reloadFindings(), [reloadFindings]);

  if (actions) return <Plan key={target} actions={actions} target={target} />;
  return (
    <>
      <PageTitle title="Plano de ação" />
      {findingsError ? <LoadError message={findingsError} retry={reloadFindings} /> : <Loading />}
    </>
  );
}

function Plan({ actions, target }: { actions: Action[]; target: string }) {
  const { findingsError, reloadFindings } = useDiagnostic();
  const [tab, setTab] = useState<ActionStatus>(() => actions.find((a) => a.id === target)?.situacao ?? 'a_fazer');
  const [adding, setAdding] = useState(false);
  const shown = actions.filter((a) => a.situacao === tab);

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Plano de ação">
        {!adding && (
          <button type="button" className={`${primaryButton} gap-1.5 pl-4`} onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden="true" />
            Nova ação
          </button>
        )}
      </PageTitle>
      {findingsError && <ErrorText>A lista pode estar desatualizada. {findingsError}</ErrorText>}
      {adding && (
        <NewAction
          onCancel={() => setAdding(false)}
          onSaved={async (status) => {
            await reloadFindings();
            setTab(status);
            setAdding(false);
          }}
        />
      )}
      {actions.length > 0 && (
        <div role="group" aria-label="Status" className="flex gap-1 rounded-xl bg-line/70 p-1 md:self-start">
          {(Object.keys(TABS) as ActionStatus[]).map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={tab === status}
              className={`min-h-11 flex-auto rounded-lg px-2 text-sm whitespace-nowrap md:px-5 ${tab === status ? 'bg-white font-semibold shadow-[0_1px_2px_rgb(0_0_0/0.05)]' : 'text-muted hover:text-ink'}`}
              onClick={() => setTab(status)}
            >
              {TABS[status].label} <span className="font-normal text-muted">{actions.filter((a) => a.situacao === status).length}</span>
            </button>
          ))}
        </div>
      )}
      {shown.length > 0 ? (
        <ul className={`divide-y divide-line ${panel}`}>
          {shown.map((a) => (
            <li key={a.id}>
              <ActionRow action={a} inPlan initiallyOpen={a.id === target} />
            </li>
          ))}
        </ul>
      ) : (
        !adding && <p className="py-8 text-center text-muted">{actions.length ? TABS[tab].empty : 'Nenhuma ação ainda.'}</p>
      )}
    </div>
  );
}
