import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { SourceLinks } from '../components/SourceLinks';
import { ErrorText, field, LevelBadge, primaryButton, secondaryButton } from '../components/ui';
import { isProblem } from '../lib/findings';
import { measurementResult, type Question } from '../lib/measurements';
import { ANSWERS, AREA_IDS, AREAS, formatGrade, isArea, parseGrade, type Answer, type Area } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

const SELECTED: Record<Answer, string> = {
  sim: 'border-ok bg-ok-bg text-ok',
  parcial: 'border-warn bg-warn-bg text-warn',
  nao: 'border-bad bg-bad-bg text-bad',
  nao_se_aplica: 'border-ink bg-ink text-white',
};

export function AreaPage() {
  const { area = '' } = useParams();
  const { diagnostic, measurement, saving, errors } = useDiagnostic();

  // Com chaves: scrollTo devolve uma Promise nos navegadores novos, e o React a tomaria por função de limpeza.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [area]);

  const base = `/diagnosticos/${diagnostic.id}`;
  if (!measurement || !isArea(area)) return <Navigate to={`${base}/radar`} replace />;

  const locked = measurement.situacao === 'concluida';
  const result = measurementResult(measurement, diagnostic.peso_consultor).areas.find((a) => a.area === area)!;
  const questions = measurement.respostas.filter((q) => q.area === area);
  const next = AREA_IDS[AREA_IDS.indexOf(area) + 1];

  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 mb-4 border-b border-line bg-bg px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 className="font-serif text-2xl">{AREAS[area]}</h2>
          <span className="flex items-center gap-3">
            <LevelBadge grade={result.grade} />
            <span className={result.grade === null ? 'text-muted' : 'font-serif text-2xl'}>{formatGrade(result.grade)}</span>
          </span>
        </div>
        <p className="flex justify-between text-sm text-muted">
          <span>
            {result.answered} de {result.total}
          </span>
          <span role="status">
            {locked ? 'Diagnóstico concluído' : saving ? 'Salvando…' : Object.keys(errors).length ? 'Há respostas não salvas' : result.answered ? 'Salvo' : ''}
          </span>
        </p>
      </div>

      <ol className="flex flex-col gap-3">
        {questions.map((q) => (
          <QuestionCard key={q.id} question={q} locked={locked} error={errors[q.id]} />
        ))}
      </ol>

      <GradeForm key={`${measurement.id}:${area}`} area={area} locked={locked} error={errors[`${measurement.id}:${area}`]} />

      <div className="mt-6 flex flex-wrap gap-3">
        {next && (
          <Link to={`${base}/areas/${next}`} className={primaryButton}>
            Próxima: {AREAS[next]}
          </Link>
        )}
        <Link to={`${base}/radar`} className={next ? secondaryButton : primaryButton}>
          Ver o Radar
        </Link>
      </div>
    </>
  );
}

function QuestionCard({ question, locked, error }: { question: Question; locked: boolean; error?: string }) {
  const { answer } = useDiagnostic();
  const textId = `pergunta-${question.id}`;
  return (
    <li className="rounded-2xl border border-line bg-white p-4">
      <p id={textId} className="font-medium">
        {question.texto}
      </p>
      {question.como_comprovar && <p className="mt-1 text-sm text-muted">Como comprovar: {question.como_comprovar}</p>}
      <div role="group" aria-labelledby={textId} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(ANSWERS) as Answer[]).map((a) => {
          const selected = question.resposta === a;
          return (
            <button
              key={a}
              type="button"
              aria-pressed={selected}
              disabled={locked}
              onClick={() => answer(question.id, a)}
              className={`min-h-11 rounded-xl border px-2 font-medium ${selected ? SELECTED[a] : 'border-line bg-white enabled:hover:border-field disabled:text-muted'}`}
            >
              {ANSWERS[a]}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 empty:hidden">
        <SourceLinks
          source={{ type: 'resposta', id: question.id }}
          reason={question.resposta ? `Radar: ${question.texto} ${ANSWERS[question.resposta]}` : ''}
          canCreate={isProblem(question.resposta)}
        />
        {question.resposta && !locked && (
          <button type="button" className="min-h-11 text-sm text-muted underline" onClick={() => answer(question.id, null)}>
            Limpar resposta
          </button>
        )}
      </div>
      {error && (
        <div className="mt-2">
          <ErrorText>Resposta não salva. {error}</ErrorText>
        </div>
      )}
    </li>
  );
}

function GradeForm({ area, locked, error }: { area: Area; locked: boolean; error?: string }) {
  const { diagnostic, measurement, grade } = useDiagnostic();
  const current = measurement!.notas_consultor.find((g) => g.area === area)?.nota ?? null;
  const show = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));
  const [text, setText] = useState(show(current));
  const [invalid, setInvalid] = useState(false);
  const weight = measurement!.peso_consultor ?? diagnostic.peso_consultor;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = parseGrade(text);
    setInvalid(value === undefined);
    if (value !== undefined) grade(area, value);
  };

  return (
    <form className="mt-3 rounded-2xl border border-line bg-white p-4" onSubmit={submit}>
      <label className="font-medium" htmlFor="consultor">
        Nota do consultor
      </label>
      <p className="mb-3 text-sm text-muted">Opcional, de 0 a 10. Pesa {percent(weight)}%.</p>
      <div className="flex gap-2">
        <input
          id="consultor"
          className={field}
          inputMode="decimal"
          autoComplete="off"
          disabled={locked}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setInvalid(false);
          }}
        />
        {!locked && (
          <button className={secondaryButton} disabled={parseGrade(text) === current}>
            Salvar
          </button>
        )}
      </div>
      {(invalid || error) && (
        <div className="mt-2">
          <ErrorText>{invalid ? 'Use um número de 0 a 10, com até uma casa decimal.' : `Nota não salva. ${error}`}</ErrorText>
        </div>
      )}
    </form>
  );
}

const percent = (weight: number) => String(Math.round(weight * 1000) / 10).replace('.', ',');
