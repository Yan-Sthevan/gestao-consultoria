import { Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ActionRow } from '../components/ActionRow';
import { ActionForm } from '../components/ActionForm';
import { CauseSection } from '../components/CauseSection';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EvidencePicker, useEvidenceOptions } from '../components/EvidencePicker';
import { FindingForm } from '../components/FindingForm';
import { menuItem, MoreMenu } from '../components/MoreMenu';
import { StatusSelect } from '../components/StatusSelect';
import { BackLink, dangerLink, ErrorText, LoadError, Loading, Panel, panel, primaryButton, secondaryButton, textAction } from '../components/ui';
import { errorMessage } from '../lib/errors';
import {
  addEvidence,
  deleteFinding,
  describeEvidence,
  FINDING_STATUSES,
  plural,
  removeEvidence,
  sameSource,
  sourceOf,
  updateFinding,
  type Finding,
  type Source,
} from '../lib/findings';
import { formatMoney } from '../lib/money';
import { listObservations, type Observation } from '../lib/observations';
import { AREAS } from '../lib/radar';
import { useLoad } from '../lib/useLoad';
import { useDiagnostic } from './DiagnosticLayout';

export function FindingPage() {
  const { achado } = useParams();
  const { diagnostic, findings, findingsError, reloadFindings } = useDiagnostic();
  useEffect(() => {
    window.scrollTo(0, 0);
    void reloadFindings();
  }, [achado, reloadFindings]);

  const list = `/diagnosticos/${diagnostic.id}/achados`;
  const finding = findings?.find((f) => f.id === achado);
  if (!finding && findingsError) return <LoadError message={findingsError} retry={reloadFindings} />;
  if (!findings) return <Loading />;
  return (
    <div className="flex flex-col gap-4">
      {/* No celular, a seta do topo já volta para a lista. */}
      <div className="hidden md:block">
        <BackLink to={list}>Todos os problemas</BackLink>
      </div>
      {finding && findingsError && <ErrorText>Os dados podem estar desatualizados. {findingsError}</ErrorText>}
      {finding ? <Content key={finding.id} finding={finding} list={list} /> : <h2 className="font-serif text-2xl">Problema não encontrado</h2>}
    </div>
  );
}

function Content({ finding, list }: { finding: Finding; list: string }) {
  const { reloadFindings } = useDiagnostic();
  const [editing, setEditing] = useState(false);
  return (
    <>
      {editing ? (
        <FindingForm
          finding={finding}
          saveLabel="Salvar"
          onCancel={() => setEditing(false)}
          onSave={async (fields) => {
            await updateFinding(finding.id, fields);
            await reloadFindings();
            setEditing(false);
          }}
        />
      ) : (
        <Summary finding={finding} list={list} onEdit={() => setEditing(true)} />
      )}
      <CauseSection finding={finding} />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <EvidenceSection finding={finding} />
        <ActionSection finding={finding} onDefineCause={() => setEditing(true)} />
      </div>
    </>
  );
}

function Summary({ finding, list, onEdit }: { finding: Finding; list: string; onEdit: () => void }) {
  const { reloadFindings } = useDiagnostic();
  const navigate = useNavigate();
  const removal = useRef<HTMLDialogElement>(null);
  const actions = finding.acoes.length;
  return (
    <section className={`flex flex-col gap-4 p-4 ${panel}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-2xl wrap-anywhere md:text-3xl">{finding.titulo}</h2>
          <p className="mt-1 text-muted">
            {AREAS[finding.area]} · Impacto {finding.impacto} · Esforço {finding.esforco}
          </p>
        </div>
        <MoreMenu>
          <button type="button" className={menuItem} onClick={onEdit}>
            Editar problema
          </button>
          <button type="button" className={`${menuItem} text-bad`} onClick={() => removal.current?.showModal()}>
            Excluir problema
          </button>
        </MoreMenu>
      </div>
      <dl className="flex flex-col gap-3">
        <div>
          <dt className="font-medium">Causa principal</dt>
          <dd className="whitespace-pre-wrap wrap-anywhere">{finding.causa ?? <span className="text-muted">Ainda não definida</span>}</dd>
        </div>
        {finding.custo_mensal !== null && (
          <div>
            <dt className="font-medium">Custo mensal do problema</dt>
            <dd>{formatMoney(finding.custo_mensal)}</dd>
          </div>
        )}
      </dl>
      <StatusSelect
        label="Status"
        options={FINDING_STATUSES}
        value={finding.situacao}
        subject={finding.titulo}
        save={async (situacao) => {
          await updateFinding(finding.id, { situacao });
          await reloadFindings();
        }}
      />
      <ConfirmDialog
        ref={removal}
        title="Excluir problema?"
        action="Excluir"
        busyLabel="Excluindo…"
        onConfirm={async () => {
          await deleteFinding(finding.id);
          navigate(list, { replace: true });
        }}
      >
        {actions > 0 && <p className="font-medium">{actions === 1 ? '1 ação também será apagada.' : `${actions} ações também serão apagadas.`}</p>}
        <p>As respostas e observações continuam. Não é possível desfazer.</p>
      </ConfirmDialog>
    </section>
  );
}

function EvidenceSection({ finding }: { finding: Finding }) {
  const { measurements, reloadFindings } = useDiagnostic();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState('');
  const [error, setError] = useState('');
  const only = finding.evidencias.length === 1;

  const remove = async (id: string) => {
    setRemoving(id);
    setError('');
    try {
      await removeEvidence([id]);
      await reloadFindings();
    } catch (err) {
      setError(errorMessage(err));
    }
    setRemoving('');
  };

  return (
    <Panel
      title="Evidências"
      action={
        !adding && (
          <button type="button" className={textAction} onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden="true" />
            Incluir evidência
          </button>
        )
      }
    >
      {adding && <AddEvidence finding={finding} onClose={() => setAdding(false)} />}
      <ul className="divide-y divide-line border-t border-line">
        {finding.evidencias.map((e) => {
          const { origin, text, area, review } = describeEvidence(e, measurements);
          return (
            <li key={e.id} className="px-4 py-3">
              <p className="whitespace-pre-wrap wrap-anywhere">{text}</p>
              <p className="mt-1 text-sm text-muted">
                {area && `${AREAS[area]} · `}
                {origin}
              </p>
              {review && <p className="mt-2 text-sm font-medium text-warn">A resposta mudou. Revise se este problema ainda vale.</p>}
              {!only && (
                <button type="button" className={`${dangerLink} -ml-3`} disabled={!!removing} onClick={() => remove(e.id)}>
                  {removing === e.id ? 'Retirando…' : 'Retirar'}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <ErrorText>{error}</ErrorText>}
    </Panel>
  );
}

function AddEvidence({ finding, onClose }: { finding: Finding; onClose: () => void }) {
  const { diagnostic } = useDiagnostic();
  const { state, retry } = useLoad(useCallback(() => listObservations(diagnostic.id), [diagnostic.id]));
  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') return <LoadError message={state.message} retry={retry} />;
  return <AddEvidenceForm finding={finding} observations={state.data} onClose={onClose} />;
}

function AddEvidenceForm({ finding, observations, onClose }: { finding: Finding; observations: Observation[]; onClose: () => void }) {
  const { diagnostic, saving, reloadFindings } = useDiagnostic();
  const [selected, setSelected] = useState<Source[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const options = useEvidenceOptions(observations).filter((o) => !finding.evidencias.some((e) => sameSource(sourceOf(e), o.source)));

  const add = async () => {
    setBusy(true);
    setError('');
    try {
      await addEvidence(finding.id, diagnostic.id, selected);
      await reloadFindings();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t border-line p-4">
      <EvidencePicker options={options} selected={selected} onChange={setSelected} />
      {error && <ErrorText>{error}</ErrorText>}
      <div className="flex flex-wrap gap-3">
        {options.length > 0 && (
          <button type="button" className={primaryButton} disabled={busy || saving || !selected.length} onClick={add}>
            {busy ? 'Incluindo…' : 'Incluir'}
          </button>
        )}
        <button type="button" className={secondaryButton} disabled={busy} onClick={onClose}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

function ActionSection({ finding, onDefineCause }: { finding: Finding; onDefineCause: () => void }) {
  const { reloadFindings } = useDiagnostic();
  const [adding, setAdding] = useState(false);
  return (
    <Panel
      title={finding.acoes.length ? plural(finding.acoes.length, 'ação', 'ações') : 'Ações'}
      action={
        finding.causa &&
        !adding && (
          <button type="button" className={textAction} onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden="true" />
            Nova ação
          </button>
        )
      }
    >
      {adding && (
        <div className="border-t border-line p-4">
          <ActionForm
            plain
            origin={{ type: 'achado', id: finding.id }}
            onCancel={() => setAdding(false)}
            onSaved={async () => {
              await reloadFindings();
              setAdding(false);
            }}
          />
        </div>
      )}
      {finding.acoes.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {finding.acoes.map((a) => (
            <li key={a.id}>
              <ActionRow action={a} />
            </li>
          ))}
        </ul>
      )}
      {!finding.acoes.length && !adding && (
        <div className="flex flex-col items-start gap-3 px-4 pb-4">
          <p className="text-muted">{finding.causa ? 'Nenhuma ação ainda.' : 'Defina a causa antes de criar a primeira ação.'}</p>
          {!finding.causa && (
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                onDefineCause();
                window.scrollTo(0, 0);
              }}
            >
              Definir causa
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}
