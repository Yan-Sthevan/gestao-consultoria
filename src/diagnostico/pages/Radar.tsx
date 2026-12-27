import { Link } from 'react-router-dom';
import { MeasurementForm } from '../components/MeasurementForm';
import { RadarChart } from '../components/RadarChart';
import { LevelBadge, secondaryButton } from '../components/ui';
import { formatDate } from '../lib/dates';
import { measurementResult } from '../lib/measurements';
import { AREAS, formatGrade } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

export function Radar() {
  const { diagnostic, measurement, search } = useDiagnostic();
  if (!measurement) return <MeasurementForm />;
  const result = measurementResult(measurement, diagnostic.peso_consultor);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl wrap-anywhere">Radar · {measurement.nome}</h2>
          <p className="text-muted">
            {formatDate(measurement.data)} · {measurement.situacao === 'concluida' ? 'Concluída' : 'Em andamento'}
          </p>
        </div>
        <Link to={`/diagnosticos/${diagnostic.id}/medicoes${search}`} className={secondaryButton}>
          Medições
        </Link>
      </div>

      <section className="mb-6 rounded-2xl border border-line bg-white p-4" aria-label="Nota geral">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-muted">Nota geral</p>
            <p className="font-serif text-5xl">{formatGrade(result.overall)}</p>
          </div>
          <LevelBadge grade={result.overall} />
        </div>
        <p className="mt-2 text-muted">
          {result.answered} de {result.total} respondidas
        </p>
        {result.overall !== null && <RadarChart areas={result.areas} />}
      </section>

      <ul className="flex flex-col gap-2">
        {result.areas.map((a) => (
          <li key={a.area}>
            <Link
              to={`/diagnosticos/${diagnostic.id}/areas/${a.area}${search}`}
              className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-white p-4 hover:border-field"
            >
              <span>
                <span className="block font-medium">{AREAS[a.area]}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                  {a.answered} de {a.total}
                  <LevelBadge grade={a.grade} />
                </span>
              </span>
              <span className={a.grade === null ? 'shrink-0 text-muted' : 'font-serif text-2xl'}>{formatGrade(a.grade)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
