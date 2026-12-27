import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ActionCard } from '../components/ActionCard';
import { ActionForm } from '../components/ActionForm';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EvidencePicker, useEvidenceOptions } from '../components/EvidencePicker';
import { FindingForm } from '../components/FindingForm';
import { StatusSelect } from '../components/StatusSelect';
import { dangerLink, ErrorText, LoadError, Loading, primaryButton, secondaryButton } from '../components/ui';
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
    <div className="flex flex-col gap-6">
      <Link to={list} className="flex min-h-11 items-center self-start text-accent-ink underline">
        Todos os achados
      </Link>
      {finding && findingsError && <ErrorText>Os dados podem estar desatualizados. {findingsError}</ErrorText>}
      {finding ? <Content key={finding.id} finding={finding} list={list} /> : <h2 className="font-serif text-2xl">Achado não encontrado</h2>}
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
      <EvidenceSection finding={finding} />
      <ActionSection finding={finding} onDefineCause={() => setEditing(true)} />
    </>
  );
}

function Summary({ finding, list, onEdit }: { finding: Finding; list: string; onEdit: () => void }) {
  const { reloadFindings } = useDiagnostic();
  const navigate = useNavigate();
  const removal = useRef<HTMLDialogElement>(null);
  const actions = finding.acoes.length;
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4">
      <div>
        <h2 className="font-serif text-2xl wrap-anywhere">{finding.titulo}</h2>
        <p className="mt-1 text-muted">
          {AREAS[finding.area]} · Impacto {finding.impacto} · Esforço {finding.esforco}
        </p>
      </div>
      <dl className="flex flex-col gap-3">
        <div>
          <dt className="font-medium">Causa</dt>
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
      <div className="flex flex-wrap gap-x-1">
        <button type="button" className={secondaryButton} onClick={onEdit}>
          Editar achado
        </button>
        <button type="button" className={dangerLink} onClick={() => removal.current?.showModal()}>
          Excluir achado
        </button>
      </div>
      <ConfirmDialog
        ref={removal}
        title="Excluir achado?"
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
    <section className="flex flex-col gap-3">
      <h3 className="font-serif text-xl">Evidências</h3>
      <ul className="flex flex-col gap-2">
        {finding.evidencias.map((e) => {
          const { origin, text, area, review } = describeEvidence(e, measurements);
          return (
            <li key={e.id} className="rounded-2xl border border-line bg-white p-4">
              <p className="whitespace-pre-wrap wrap-anywhere">{text}</p>
              <p className="mt-1 text-sm text-muted">
                {area && `${AREAS[area]} · `}
                {origin}
              </p>
              {review && <p className="mt-2 text-sm font-medium text-warn">A resposta mudou. Revise se este achado ainda vale.</p>}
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
      {adding ? (
        <AddEvidence finding={finding} onClose={() => setAdding(false)} />
      ) : (
        <button type="button" className={`${secondaryButton} self-start`} onClick={() => setAdding(true)}>
          Incluir evidência
        </button>
      )}
    </section>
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
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4">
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
    <section className="flex flex-col gap-3">
      <h3 className="font-serif text-xl">{finding.acoes.length ? plural(finding.acoes.length, 'ação', 'ações') : 'Ações'}</h3>
      {finding.acoes.map((a) => (
        <ActionCard key={a.id} action={a} />
      ))}
      {adding ? (
        <ActionForm
          origin={{ type: 'achado', id: finding.id }}
          onCancel={() => setAdding(false)}
          onSaved={async () => {
            await reloadFindings();
            setAdding(false);
          }}
        />
      ) : finding.causa ? (
        <button type="button" className={`${primaryButton} self-start`} onClick={() => setAdding(true)}>
          Nova ação
        </button>
      ) : (
        <>
          <p>Defina a causa antes de criar a primeira ação.</p>
          <button
            type="button"
            className={`${secondaryButton} self-start`}
            onClick={() => {
              onDefineCause();
              window.scrollTo(0, 0);
            }}
          >
            Definir causa
          </button>
        </>
      )}
    </section>
  );
}
