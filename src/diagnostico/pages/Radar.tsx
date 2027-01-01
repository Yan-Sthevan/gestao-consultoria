import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RadarChart } from '../components/RadarChart';
import { StartRadar } from '../components/StartRadar';
import { LevelBadge } from '../components/ui';
import { WeightForm } from '../components/WeightForm';
import { measurementResult } from '../lib/measurements';
import { AREAS, formatAreaGrade, formatGrade } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

export function Radar() {
  const { diagnostic, measurement } = useDiagnostic();
  if (!measurement) return <StartRadar />;
  const result = measurementResult(measurement, diagnostic.peso_consultor);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-serif text-3xl">Radar</h2>
        <p className="text-muted">
          {result.answered} de {result.total} respondidas
        </p>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <div className="contents lg:flex lg:flex-col lg:gap-4">
          <section className="rounded-2xl border border-line bg-white p-4" aria-label="Nota geral">
            <div className="flex items-center justify-between gap-3">
              <p className={result.overall === null ? 'text-lg text-muted' : 'font-serif text-4xl'}>{formatGrade(result.overall)}</p>
              <LevelBadge grade={result.overall} />
            </div>
            {result.overall !== null && <RadarChart areas={result.areas} />}
          </section>
          {measurement.situacao === 'em_andamento' && (
            <div className="max-lg:order-last">
              <WeightForm />
            </div>
          )}
        </div>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {result.areas.map((a) => (
            <li key={a.area}>
              <Link to={`/diagnosticos/${diagnostic.id}/areas/${a.area}`} className="flex min-h-15 items-center gap-3 py-2 pr-3 pl-4 hover:bg-bg">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{AREAS[a.area]}</span>
                  <span className="block text-sm text-muted">
                    {a.answered} de {a.total}
                  </span>
                </span>
                <span className={a.grade === null ? 'text-sm text-muted' : 'font-serif text-xl'}>{formatAreaGrade(a)}</span>
                <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-field" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
