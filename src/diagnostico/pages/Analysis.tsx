import { ChevronRight, FileDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnalysisPdf, type PdfPage } from '../components/AnalysisPdf';
import { CostChart, MatrixChart, NumberDot, ProgressChart } from '../components/analysisCharts';
import { CauseList, Fishbone } from '../components/Fishbone';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RadarChart } from '../components/RadarChart';
import { ErrorText, LevelBadge, LoadError, Loading, PageTitle, Panel, primaryButton, field, textAction } from '../components/ui';
import { costItems, matrixItems, paginate, planProgress, type Numbered } from '../lib/analysis';
import { today } from '../lib/dates';
import { plural, type Action, type Finding } from '../lib/findings';
import { measurementResult } from '../lib/measurements';
import { formatMoney } from '../lib/money';
import { AREAS, formatAreaGrade, formatGrade, type RadarResult } from '../lib/radar';
import { useDiagnostic } from './DiagnosticLayout';

export function Analysis() {
  const { diagnostic, measurement, findings, actions, findingsError, reloadFindings } = useDiagnostic();
  useEffect(() => void reloadFindings(), [reloadFindings]);
  if (!findings || !actions)
    return (
      <>
        <PageTitle title="Análises" />
        {findingsError ? <LoadError message={findingsError} retry={reloadFindings} /> : <Loading />}
      </>
    );
  return <Charts result={measurement && measurementResult(measurement, diagnostic.peso_consultor)} findings={findings} actions={actions} />;
}

const cumulativeNote = (total: number) => `A porcentagem é a soma até aquela linha. Total: ${formatMoney(total).replace(',00', '')} por mês.`;

function Charts({ result, findings, actions }: { result?: RadarResult; findings: Finding[]; actions: Action[] }) {
  const { diagnostic, findingsError } = useDiagnostic();
  const base = `/diagnosticos/${diagnostic.id}`;
  const matrix = matrixItems(findings);
  const costs = costItems(findings);
  const progress = planProgress(actions, today());

  // Só o que tem dados pode ir para o PDF.
  const charts: { id: string; title: string; pages: () => PdfPage[] }[] = [];
  if (result && result.overall !== null) charts.push({ id: 'radar', title: 'Radar', pages: () => [{ key: 'radar', title: 'Radar', body: <RadarPage result={result} /> }] });
  if (matrix.length) charts.push({ id: 'matriz', title: 'Esforço e impacto', pages: () => matrixPages(matrix) });
  if (costs.items.length)
    charts.push({
      id: 'custos',
      title: 'Custo dos problemas',
      pages: () =>
        paginate(costs.items, 7).map((items, i) => ({
          key: `custos ${i}`,
          title: continued('Custo dos problemas', i),
          body: (
            <>
              <CostChart items={items} max={costs.items[0].value} />
              <p className="mt-5 text-sm text-muted">{cumulativeNote(costs.total)}</p>
            </>
          ),
        })),
    });
  if (actions.length)
    charts.push({ id: 'plano', title: 'Andamento do plano', pages: () => [{ key: 'plano', title: 'Andamento do plano', body: <div className="text-lg"><ProgressChart progress={progress} /></div> }] });

  const explained = findings.filter((f) => f.causas_possiveis.length);
  for (const f of explained)
    charts.push({
      id: `ishikawa ${f.id}`,
      title: `Ishikawa: ${f.titulo}`,
      pages: () => [{ key: `ishikawa ${f.id}`, title: `Causas de “${f.titulo}”`, body: <Fishbone title={f.titulo} causes={f.causas_possiveis} className="min-h-0" /> }],
    });

  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Análises">{charts.length > 0 && <ExportPdf charts={charts} />}</PageTitle>
      {findingsError && <ErrorText>Os gráficos podem estar desatualizados. {findingsError}</ErrorText>}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        {/* No celular, uma coluna na ordem indicada; no computador, duas colunas independentes, sem vãos. */}
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
          <div className="max-lg:order-1">
            <Panel title="Radar" action={result && result.overall !== null && <span className="pr-1 font-serif text-3xl">{formatGrade(result.overall)}</span>}>
              <div className="px-4 pb-4">{result && result.overall !== null ? <RadarChart areas={result.areas} /> : <Empty>Nenhuma pergunta do Radar respondida.</Empty>}</div>
            </Panel>
          </div>
          <div className="max-lg:order-3">
            <Panel title="Custo dos problemas">
              <div className="px-4 pb-4">
                {costs.items.length ? (
                  <>
                    <CostChart items={costs.items} max={costs.items[0].value} />
                    <p className="mt-4 text-sm text-muted">{cumulativeNote(costs.total)}</p>
                  </>
                ) : (
                  <Empty>Nenhum problema em aberto tem custo mensal preenchido.</Empty>
                )}
              </div>
            </Panel>
          </div>
        </div>
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
          <div className="max-lg:order-2">
            <Panel title="Esforço e impacto">
              {matrix.length ? (
                <>
                  <div className="px-3 pb-3">
                    <MatrixChart items={matrix} />
                  </div>
                  <ul className="divide-y divide-line overflow-hidden rounded-b-2xl border-t border-line">
                    {matrix.map((item) => (
                      <li key={item.id}>
                        <Link to={`${base}/achados/${item.id}`} className="flex min-h-11 items-center gap-3 py-2 pr-3 pl-4 hover:bg-bg">
                          <NumberDot>{item.number}</NumberDot>
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 wrap-anywhere">{item.titulo}</span>
                            <span className="block text-sm text-muted">{ratings(item)}</span>
                          </span>
                          <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-field" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <div className="px-4 pb-4">
                  <Empty>{findings.length ? 'Todos os problemas estão resolvidos.' : 'Nenhum problema ainda.'}</Empty>
                </div>
              )}
            </Panel>
          </div>
          <div className="max-lg:order-4">
            <Panel title="Andamento do plano">
              <div className="px-4 pb-2">{actions.length ? <ProgressChart progress={progress} /> : <Empty>Nenhuma ação ainda.</Empty>}</div>
            </Panel>
          </div>
        </div>
      </div>
      <IshikawaPanel findings={explained} base={base} />
    </div>
  );
}

const Empty = ({ children }: { children: string }) => <p className="text-muted">{children}</p>;
const ratings = (item: Numbered) => `Impacto ${item.impacto}, esforço ${item.esforco}`;
const continued = (title: string, page: number) => (page ? `${title} (continuação)` : title);

function IshikawaPanel({ findings, base }: { findings: Finding[]; base: string }) {
  const [id, setId] = useState('');
  const finding = findings.find((f) => f.id === id) ?? findings[0];
  return (
    <Panel
      title="Ishikawa"
      action={
        finding && (
          <Link to={`${base}/achados/${finding.id}`} className={textAction}>
            Editar causas
          </Link>
        )
      }
    >
      <div className="px-4 pb-4">
        {finding ? (
          <>
            {findings.length > 1 ? (
              <select aria-label="Problema" className={`${field} max-w-xl`} value={finding.id} onChange={(e) => setId(e.target.value)}>
                {findings.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.titulo}
                  </option>
                ))}
              </select>
            ) : (
              <p className="font-medium wrap-anywhere lg:hidden">{finding.titulo}</p>
            )}
            <div className="mt-2 lg:sr-only">
              <CauseList causes={finding.causas_possiveis} />
            </div>
            <div className="mt-5 hidden lg:block">
              <Fishbone title={finding.titulo} causes={finding.causas_possiveis} className="mx-auto max-w-5xl" />
            </div>
          </>
        ) : (
          <Empty>Nenhum problema tem causas possíveis.</Empty>
        )}
      </div>
    </Panel>
  );
}

function RadarPage({ result }: { result: RadarResult }) {
  return (
    <div className="grid grid-cols-[3fr_2fr] items-center gap-10">
      <div className="[&>svg]:max-w-none">
        <RadarChart areas={result.areas} />
      </div>
      <div>
        <p className="mb-3 flex items-center gap-4">
          <span className="font-serif text-6xl">{formatGrade(result.overall)}</span>
          <LevelBadge grade={result.overall} />
        </p>
        <ul className="divide-y divide-line border-t border-line">
          {result.areas.map((a) => (
            <li key={a.area} className="flex items-baseline justify-between gap-4 py-1.5">
              {AREAS[a.area]}
              <span className={a.grade === null ? 'text-muted' : 'font-semibold'}>{formatAreaGrade(a)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">
          {result.answered} de {result.total} perguntas respondidas
        </p>
      </div>
    </div>
  );
}

const matrixPages = (items: Numbered[]): PdfPage[] =>
  paginate(items, 8, 16).map((list, i) => ({
    key: `matriz ${i}`,
    title: continued('Esforço e impacto', i),
    body: i ? (
      <PdfList items={list} columns />
    ) : (
      <div className="grid grid-cols-[3fr_2fr] items-center gap-10">
        <MatrixChart items={items} tall />
        <PdfList items={list} />
      </div>
    ),
  }));

const PdfList = ({ items, columns }: { items: Numbered[]; columns?: boolean }) => (
  <ul className={`grid gap-x-10 gap-y-2.5 ${columns ? 'grid-flow-col grid-cols-2 grid-rows-8' : ''}`}>
    {items.map((item) => (
      <li key={item.id} className="flex items-center gap-3">
        <NumberDot>{item.number}</NumberDot>
        <span className="min-w-0 text-sm">
          <span className="line-clamp-2 wrap-anywhere">{item.titulo}</span>
          <span className="block text-muted">{ratings(item)}</span>
        </span>
      </li>
    ))}
  </ul>
);

function ExportPdf({ charts }: { charts: { id: string; title: string; pages: () => PdfPage[] }[] }) {
  const { diagnostic } = useDiagnostic();
  const dialog = useRef<HTMLDialogElement>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [printing, setPrinting] = useState<PdfPage[]>([]);
  const pages = charts.filter((c) => !skipped.includes(c.id)).flatMap((c) => c.pages());

  const print = async () => {
    dialog.current?.close();
    // Tudo no mesmo toque: alguns celulares só abrem a impressão assim. As páginas ficam montadas,
    // porque neles o aviso de que terminou chega antes de o PDF ser gerado.
    flushSync(() => setPrinting(pages));
    // O título da página vira o nome sugerido para o arquivo.
    const title = document.title;
    document.title = `Análises - ${diagnostic.clientName} - ${diagnostic.data}`;
    window.addEventListener('afterprint', () => (document.title = title), { once: true });
    window.print();
  };

  return (
    <>
      <button type="button" className={`${primaryButton} gap-2 pl-4`} onClick={() => dialog.current?.showModal()}>
        <FileDown size={18} aria-hidden="true" />
        Exportar PDF
      </button>
      <ConfirmDialog ref={dialog} title="Exportar PDF" action={pages.length ? `Exportar ${plural(pages.length, 'página', 'páginas')}` : 'Exportar'} busyLabel="Abrindo…" disabled={!pages.length} onConfirm={print}>
        <ul className="divide-y divide-line border-y border-line">
          {charts.map((c) => (
            <li key={c.id}>
              <label className="flex min-h-11 items-center gap-3 py-1.5">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-accent"
                  checked={!skipped.includes(c.id)}
                  onChange={(e) => setSkipped((list) => (e.target.checked ? list.filter((id) => id !== c.id) : [...list, c.id]))}
                />
                <span className="line-clamp-2 min-w-0 wrap-anywhere">{c.title}</span>
              </label>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">Na janela que abrir, escolha “Salvar como PDF”.</p>
      </ConfirmDialog>
      <AnalysisPdf pages={printing} />
    </>
  );
}
