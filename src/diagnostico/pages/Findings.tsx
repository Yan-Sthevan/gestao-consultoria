import { Plus } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ErrorText, FindingBadge, LinkRow, LoadError, Loading, PageTitle, panel, primaryButton } from '../components/ui';
import { describeEvidence, plural, type Finding } from '../lib/findings';
import { AREAS } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

export function Findings() {
  const { diagnostic, findings, findingsError, reloadFindings } = useDiagnostic();
  useEffect(() => void reloadFindings(), [reloadFindings]);
  const base = `/diagnosticos/${diagnostic.id}/achados`;

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Problemas">
        <Link to={`${base}/novo`} className={`${primaryButton} gap-1.5 pl-4`}>
          <Plus size={18} aria-hidden="true" />
          Registrar problema
        </Link>
      </PageTitle>
      {!findings && !findingsError && <Loading />}
      {!findings && findingsError && <LoadError message={findingsError} retry={reloadFindings} />}
      {findings && findingsError && <ErrorText>A lista pode estar desatualizada. {findingsError}</ErrorText>}
      {findings?.length === 0 && <p className="py-8 text-center text-muted">Nenhum problema ainda.</p>}
      {!!findings?.length && (
        <ul className={`divide-y divide-line overflow-hidden ${panel}`}>
          {findings.map((f) => (
            <li key={f.id}>
              <LinkRow to={`${base}/${f.id}`}>
                <FindingSummary finding={f} />
              </LinkRow>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const SHOWN = 2;

function FindingSummary({ finding }: { finding: Finding }) {
  const { measurements } = useDiagnostic();
  const evidence = finding.evidencias.map((e) => ({ id: e.id, ...describeEvidence(e, measurements) }));
  return (
    <>
      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className="font-semibold wrap-anywhere">{finding.titulo}</h3>
        <FindingBadge status={finding.situacao} />
      </span>
      <span className="mt-0.5 block text-sm text-muted">
        {AREAS[finding.area]} · Impacto {finding.impacto} · Esforço {finding.esforco} ·{' '}
        {finding.acoes.length ? plural(finding.acoes.length, 'ação', 'ações') : 'Sem ações'}
      </span>
      <span className="mt-2 flex flex-col gap-1 border-l-2 border-line pl-3 text-sm">
        {evidence.slice(0, SHOWN).map((e) => (
          <span key={e.id} className="line-clamp-1 wrap-anywhere">
            {e.text}
          </span>
        ))}
        {evidence.length > SHOWN && <span className="text-muted">Mais {plural(evidence.length - SHOWN, 'evidência', 'evidências')}</span>}
      </span>
      {evidence.some((e) => e.review) && <span className="mt-2 block text-sm font-medium text-warn">Uma resposta mudou. Revise o problema.</span>}
    </>
  );
}
