import { useState } from 'react';
import { isProblem, sameSource, type Source } from '../lib/findings';
import type { Observation } from '../lib/observations';
import { ANSWERS, AREA_IDS, AREAS, type Area } from '../lib/radar';
import { useDiagnostic } from '../pages/DiagnosticLayout';
import { field } from './ui';

export interface Option {
  source: Source;
  area: Area;
  origin: string;
  text: string;
}

/** Respostas "Não" e "Parcial" da medição em exibição, e todas as observações. */
export function useEvidenceOptions(observations: Observation[]): Option[] {
  const { measurement } = useDiagnostic();
  return [
    ...(measurement?.respostas ?? [])
      .filter((q) => isProblem(q.resposta))
      .map((q): Option => ({ source: { type: 'resposta', id: q.id }, area: q.area, origin: `Radar: ${ANSWERS[q.resposta!]}`, text: q.texto })),
    ...observations.map((o): Option => ({ source: { type: 'observacao', id: o.id }, area: o.area, origin: 'Observação', text: o.texto })),
  ];
}

interface Props {
  options: Option[];
  selected: Source[];
  onChange: (selected: Source[]) => void;
}

export function EvidencePicker({ options, selected, onChange }: Props) {
  const [filter, setFilter] = useState<Area | ''>('');
  const isSelected = (o: Option) => selected.some((s) => sameSource(s, o.source));
  const areas = AREA_IDS.filter((a) => options.some((o) => o.area === a));
  // As marcadas continuam à vista mesmo com outro filtro.
  const shown = options.filter((o) => !filter || o.area === filter || isSelected(o));

  if (!options.length) return <p className="text-muted">Nenhuma resposta “Não” ou “Parcial” nem observação disponível.</p>;
  return (
    <div className="flex flex-col gap-3">
      {areas.length > 1 && (
        <select aria-label="Filtrar evidências por área" className={field} value={filter} onChange={(e) => setFilter(e.target.value as Area | '')}>
          <option value="">Todas as áreas</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {AREAS[a]}
            </option>
          ))}
        </select>
      )}
      <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto">
        {shown.map((o) => (
          <li key={o.source.type + o.source.id}>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-checked:border-ink has-checked:bg-paper">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-ink"
                checked={isSelected(o)}
                onChange={(e) => onChange(e.target.checked ? [...selected, o.source] : selected.filter((s) => !sameSource(s, o.source)))}
              />
              <span className="min-w-0">
                <span className="line-clamp-3 wrap-anywhere">{o.text}</span>
                <span className="text-sm text-muted">
                  {AREAS[o.area]} · {o.origin}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
