import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { actionsOf, plural, type Action, type ActionOrigin, type ActionStatus } from '../lib/findings';
import { listObservations, type Observation } from '../lib/observations';
import { AREA_IDS, AREAS, type Area } from '../lib/radar';
import { useLoad } from '../lib/useLoad';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { ActionForm } from './ActionForm';
import { useEvidenceOptions } from './EvidencePicker';
import { ErrorText, field, LoadError, Loading, secondaryButton } from './ui';

interface Props {
  onSaved: (status: ActionStatus) => void;
  onCancel: () => void;
}

interface Origin {
  source: ActionOrigin;
  area: Area;
  label: string;
  text: string;
  /** Sugestão para o "por quê". */
  reason: string;
  /** O banco exige a causa antes da primeira ação de um problema. */
  needsCause?: boolean;
}

/** Cria uma ação sem sair do plano: primeiro a origem, depois o formulário. */
export function NewAction(props: Props) {
  const { diagnostic } = useDiagnostic();
  const { state, retry } = useLoad(useCallback(() => listObservations(diagnostic.id), [diagnostic.id]));
  return (
    <section aria-label="Nova ação" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4">
      <h3 className="font-serif text-xl">Nova ação</h3>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError message={state.message} retry={retry} />}
      {state.status === 'ready' ? (
        <Steps observations={state.data} {...props} />
      ) : (
        <button type="button" className={`${secondaryButton} self-start`} onClick={props.onCancel}>
          Cancelar
        </button>
      )}
    </section>
  );
}

function Steps({ observations, onSaved, onCancel }: Props & { observations: Observation[] }) {
  const { findings, actions, saving } = useDiagnostic();
  const [chosen, setChosen] = useState<Origin | null>(null);
  const [picking, setPicking] = useState(true);

  const origins: Origin[] = [
    ...(findings ?? [])
      .filter((f) => f.situacao !== 'resolvido')
      .map((f): Origin => ({
        source: { type: 'achado', id: f.id },
        area: f.area,
        label: 'Problema',
        text: f.titulo,
        reason: f.causa ? `Causa: ${f.causa}`.slice(0, 1000) : '',
        needsCause: !f.causa,
      })),
    ...useEvidenceOptions(observations).map((o): Origin => ({
      source: o.source,
      area: o.area,
      label: o.origin,
      text: o.text,
      reason: (o.source.type === 'resposta' ? `Radar: ${o.text} ${o.origin.replace('Radar: ', '')}` : `Observação: ${o.text}`).slice(0, 1000),
    })),
  ];

  return (
    <>
      {picking && (
        <OriginPicker
          origins={origins}
          actions={actions}
          onPick={(o) => {
            setChosen(o);
            setPicking(false);
          }}
          onCancel={() => (chosen ? setPicking(false) : onCancel())}
        />
      )}
      {chosen && (
        // Continua montado durante a troca, para não perder o que foi digitado.
        <div hidden={picking}>
          <div className="mb-4 rounded-xl bg-paper p-3">
            <p className="line-clamp-3 wrap-anywhere">{chosen.text}</p>
            <p className="text-sm text-muted">
              {AREAS[chosen.area]} · {chosen.label}
            </p>
            <button type="button" className="min-h-11 text-accent-ink underline" onClick={() => setPicking(true)}>
              Trocar origem
            </button>
          </div>
          <ActionForm
            plain
            origin={chosen.source}
            reason={chosen.reason}
            blocked={saving ? 'Aguarde: a resposta ainda está sendo salva.' : undefined}
            onSaved={onSaved}
            onCancel={onCancel}
          />
        </div>
      )}
    </>
  );
}

interface PickerProps {
  origins: Origin[];
  actions: Action[] | null;
  onPick: (origin: Origin) => void;
  onCancel: () => void;
}

function OriginPicker({ origins, actions, onPick, onCancel }: PickerProps) {
  const { diagnostic, findingsError } = useDiagnostic();
  const [filter, setFilter] = useState<Area | ''>('');
  const base = `/diagnosticos/${diagnostic.id}`;
  const areas = AREA_IDS.filter((a) => origins.some((o) => o.area === a));
  const count = (o: Origin) => (o.source.type === 'achado' ? actions?.filter((a) => a.achado_id === o.source.id) : actionsOf(actions, o.source))?.length ?? 0;

  return (
    <>
      <p className="font-medium">{origins.length ? 'De onde ela vem?' : 'Responda ao Radar ou registre uma observação primeiro.'}</p>
      {findingsError && <ErrorText>A lista pode estar desatualizada. {findingsError}</ErrorText>}
      {areas.length > 1 && (
        <select aria-label="Filtrar por área" className={field} value={filter} onChange={(e) => setFilter(e.target.value as Area | '')}>
          <option value="">Todas as áreas</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {AREAS[a]}
            </option>
          ))}
        </select>
      )}
      {origins.length > 0 && (
        <ul className="max-h-96 divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {origins
            .filter((o) => !filter || o.area === filter)
            .map((o) => {
              const existing = count(o);
              return (
                <li key={o.source.type + o.source.id}>
                  <button
                    type="button"
                    disabled={o.needsCause}
                    className="min-h-11 w-full px-3 py-2.5 text-left enabled:hover:bg-bg disabled:bg-paper"
                    onClick={() => onPick(o)}
                  >
                    <span className="line-clamp-3 wrap-anywhere">{o.text}</span>
                    <span className="text-sm text-muted">
                      {AREAS[o.area]} · {o.label}
                      {existing > 0 && ` · já tem ${plural(existing, 'ação', 'ações')}`}
                      {o.needsCause && ' · defina a causa antes'}
                    </span>
                  </button>
                </li>
              );
            })}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="button" className={secondaryButton} onClick={onCancel}>
          Cancelar
        </button>
        {!origins.length && (
          <Link to={`${base}/radar`} className="flex min-h-11 items-center text-accent-ink underline">
            Ir para o Radar
          </Link>
        )}
        <Link to={`${base}/observacoes`} className="flex min-h-11 items-center text-accent-ink underline">
          Registrar observação
        </Link>
      </div>
    </>
  );
}
