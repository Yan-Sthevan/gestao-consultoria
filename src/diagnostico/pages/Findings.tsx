import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ErrorText, FindingBadge, LoadError, Loading, primaryButton } from '../components/ui';
import { describeEvidence, plural, type Finding } from '../lib/findings';
import { AREAS } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

export function Findings() {
  const { diagnostic, findings, findingsError, reloadFindings, search } = useDiagnostic();
  useEffect(() => void reloadFindings(), [reloadFindings]);
  const base = `/diagnosticos/${diagnostic.id}/achados`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl">Achados</h2>
        <Link to={`${base}/novo${search}`} className={primaryButton}>
          Criar achado
        </Link>
      </div>
      {!findings && !findingsError && <Loading />}
      {!findings && findingsError && <LoadError message={findingsError} retry={reloadFindings} />}
      {findings && findingsError && <ErrorText>A lista pode estar desatualizada. {findingsError}</ErrorText>}
      {findings?.length === 0 && <p className="py-6 text-center text-muted">Nenhum achado ainda.</p>}
      <ul className="flex flex-col gap-3">
        {findings?.map((f) => (
          <li key={f.id}>
            <FindingCard finding={f} to={`${base}/${f.id}${search}`} />
          </li>
        ))}
      </ul>
    </div>
  );
}

const SHOWN = 3;

function FindingCard({ finding, to }: { finding: Finding; to: string }) {
  const { measurements } = useDiagnostic();
  const evidence = finding.evidencias.map((e) => ({ id: e.id, ...describeEvidence(e, measurements) }));
  return (
    <Link to={to} className="block rounded-2xl border border-line bg-white p-4 hover:border-field">
      <span className="flex items-start justify-between gap-3">
        <span className="font-serif text-xl wrap-anywhere">{finding.titulo}</span>
        <FindingBadge status={finding.situacao} />
      </span>
      <span className="mt-1 block text-sm text-muted">
        {AREAS[finding.area]} · Impacto {finding.impacto} · Esforço {finding.esforco} ·{' '}
        {finding.acoes.length ? plural(finding.acoes.length, 'ação', 'ações') : 'Sem ações'}
      </span>
      <span className="mt-3 flex flex-col gap-1.5 border-l-2 border-line pl-3">
        {evidence.slice(0, SHOWN).map((e) => (
          <span key={e.id}>
            <span className="line-clamp-2 wrap-anywhere">{e.text}</span>
            <span className="text-sm text-muted">{e.origin}</span>
          </span>
        ))}
        {evidence.length > SHOWN && <span className="text-sm text-muted">Mais {plural(evidence.length - SHOWN, 'evidência', 'evidências')}</span>}
      </span>
      {evidence.some((e) => e.review) && <span className="mt-3 block text-sm font-medium text-warn">Uma resposta mudou. Revise o achado.</span>}
    </Link>
  );
}
