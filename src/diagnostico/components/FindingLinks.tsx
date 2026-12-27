import { Link } from 'react-router-dom';
import { findingsOf, type Source } from '../lib/findings';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { secondaryButton } from './ui';

/** Links para os achados que usam esta evidência. Sem nenhum, oferece criar (se `canCreate`). */
export function FindingLinks({ source, canCreate }: { source: Source; canCreate: boolean }) {
  const { diagnostic, findings, search } = useDiagnostic();
  const base = `/diagnosticos/${diagnostic.id}/achados`;
  const linked = findingsOf(findings, source);
  if (linked.length)
    return linked.map((f) => (
      <Link key={f.id} to={`${base}/${f.id}${search}`} className="flex min-h-11 items-center text-accent-ink underline wrap-anywhere">
        Achado: {f.titulo}
      </Link>
    ));
  if (!canCreate) return null;
  return (
    <Link to={`${base}/novo${search ? `${search}&` : '?'}${source.type}=${source.id}`} className={secondaryButton}>
      Criar achado
    </Link>
  );
}
