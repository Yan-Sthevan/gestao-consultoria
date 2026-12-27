import { useCallback, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { EvidencePicker, useEvidenceOptions } from '../components/EvidencePicker';
import { FindingForm } from '../components/FindingForm';
import { LoadError, Loading } from '../components/ui';
import { createFinding, sameSource, type Source } from '../lib/findings';
import { listObservations, type Observation } from '../lib/observations';
import { useLoad } from '../lib/useLoad';
import { useDiagnostic } from './DiagnosticLayout';

/** Pode abrir com a evidência no endereço: ?resposta= ou ?observacao=. */
export function NewFinding() {
  const { diagnostic } = useDiagnostic();
  const { state, retry } = useLoad(useCallback(() => listObservations(diagnostic.id), [diagnostic.id]));
  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-serif text-2xl">Novo achado</h2>
      {state.status === 'loading' && <Loading />}
      {state.status === 'error' && <LoadError message={state.message} retry={retry} />}
      {state.status === 'ready' && <Form observations={state.data} />}
    </div>
  );
}

function Form({ observations }: { observations: Observation[] }) {
  const { diagnostic, search, saving, reloadFindings } = useDiagnostic();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const options = useEvidenceOptions(observations);
  const [id] = useState(() => crypto.randomUUID());
  const [chosen, setChosen] = useState<Source[]>(() =>
    (['resposta', 'observacao'] as const).flatMap((type) => {
      const value = params.get(type);
      return value ? [{ type, id: value }] : [];
    }),
  );
  // Só o que ainda vale: a resposta pode ter voltado ao valor anterior se não foi salva.
  const selected = chosen.filter((s) => options.some((o) => sameSource(o.source, s)));
  const first = options.find((o) => selected.some((s) => sameSource(s, o.source)));
  const base = `/diagnosticos/${diagnostic.id}/achados`;

  return (
    <FindingForm
      initialArea={first?.area}
      saveLabel="Criar achado"
      blocked={saving ? 'Aguarde: ainda há respostas do Radar sendo salvas.' : selected.length ? undefined : 'Marque pelo menos uma evidência.'}
      onCancel={() => navigate(-1)}
      onSave={async (fields) => {
        await createFinding(id, diagnostic.id, fields, selected);
        await reloadFindings();
        navigate(`${base}/${id}${search}`, { replace: true });
      }}
    >
      <fieldset>
        <legend className="mb-1.5 font-medium">Evidências</legend>
        <EvidencePicker options={[...options].sort((a, b) => Number(b === first) - Number(a === first))} selected={selected} onChange={setChosen} />
      </fieldset>
    </FindingForm>
  );
}
