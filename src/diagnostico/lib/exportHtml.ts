import { CATEGORY_IDS, CAUSE_CATEGORIES, causesOf } from './causes';
import type { ClientData, DiagnosticData } from './clientData';
import { formatDate, formatDateTime } from './dates';
import { diagnosticName, STATUSES, statusOf, TYPES } from './diagnostics';
import { ACTION_STATUSES, causeOf, describeEvidence, FINDING_STATUSES, type Action } from './findings';
import { measurementResult, type Measurement } from './measurements';
import { formatMoney } from './money';
import { ANSWERS, AREAS, formatGrade, level, LEVELS } from './radar';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Todo texto digitado passa por aqui, para nunca virar código no arquivo. */
export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ENTITIES[c]);
const e = escapeHtml;

const STYLE = `body{font:16px/1.5 system-ui,sans-serif;color:#0b0b0b;max-width:800px;margin:0 auto;padding:24px 16px}
h1,h2,h3{font-family:Georgia,serif;font-weight:400;line-height:1.2}h1{font-size:32px}h2{font-size:26px;border-top:1px solid #ccc;padding-top:24px;margin-top:40px}h3{font-size:20px;margin-top:28px}
table{width:100%;border-collapse:collapse}td,th{text-align:left;vertical-align:top;padding:6px 8px 6px 0;border-bottom:1px solid #e4e4e4}td:last-child,th:last-child{white-space:nowrap}
article{border:1px solid #e4e4e4;border-radius:12px;padding:16px;margin:12px 0;break-inside:avoid}p{margin:6px 0}.t{white-space:pre-wrap;overflow-wrap:anywhere}.m{color:#666}img{max-width:100%;max-height:480px;border-radius:8px}`;

const gradeText = (grade: number | null) => (grade === null ? formatGrade(null) : `${formatGrade(grade)} (${LEVELS[level(grade)]})`);

function measurementHtml(m: Measurement, weight: number) {
  const result = measurementResult(m, weight);
  const areas = result.areas.map((a) => {
    const consultant = m.notas_consultor.find((g) => g.area === a.area);
    const rows = m.respostas
      .filter((q) => q.area === a.area)
      .map((q) => `<tr><td>${e(q.texto)}</td><td>${q.resposta ? ANSWERS[q.resposta] : 'Sem resposta'}</td></tr>`);
    return `<h4>${AREAS[a.area]}: ${gradeText(a.grade)}</h4>${consultant ? `<p class="m">Nota do consultor: ${formatGrade(consultant.nota)}</p>` : ''}<table>${rows.join('')}</table>`;
  });
  return `<h3>Radar</h3><p class="m">${result.answered} de ${result.total} respondidas</p>
<p>Nota geral: <strong>${gradeText(result.overall)}</strong></p>${areas.join('')}`;
}

const actionHtml = (a: Action, source = '') =>
  `<li><span class="t">${e(a.o_que)}</span><p class="t m">Por quê: ${e(a.por_que)}</p>${source && `<p class="t m">${e(source)}</p>`}<p class="m">${e(a.responsavel ?? 'Sem responsável')} · ${a.prazo ? formatDate(a.prazo) : 'Sem prazo'} · ${ACTION_STATUSES[a.situacao]}</p></li>`;

function diagnosticHtml({ diagnostic, measurements, observations, findings, actions: all }: DiagnosticData, photos: Record<string, string>) {
  const observationHtml = observations.map((o) => {
    const photo = !o.foto_caminho
      ? ''
      : photos[o.foto_caminho]
        ? `<img src="${photos[o.foto_caminho]}" alt="Foto da observação">`
        : '<p><strong>Foto não incluída: não foi possível baixá-la.</strong></p>';
    return `<article><p class="m">${AREAS[o.area]} · ${formatDateTime(o.criado_em)}</p><p class="t">${e(o.texto)}</p>${photo}</article>`;
  });
  const findingHtml = findings.map((f) => {
    const evidence = f.evidencias.map((x) => describeEvidence(x, measurements)).map((x) => `<li><span class="t">${e(x.text)}</span> <span class="m">${e(x.origin)}</span></li>`);
    const actions = f.acoes.map((a) => {
      const cause = causeOf(a, f);
      return actionHtml(a, cause && `Causa: ${cause.texto}`);
    });
    const causes = CATEGORY_IDS.flatMap((id) => causesOf(f.causas_possiveis, id).map((c) => `<li>${CAUSE_CATEGORIES[id]}: <span class="t">${e(c.texto)}</span></li>`));
    return `<article><p><strong class="t">${e(f.titulo)}</strong></p><p class="m">${AREAS[f.area]} · Impacto ${f.impacto} · Esforço ${f.esforco} · ${FINDING_STATUSES[f.situacao]}</p>
${f.causa ? `<p class="t">Causa principal: ${e(f.causa)}</p>` : ''}${f.custo_mensal === null ? '' : `<p>Custo mensal do problema: ${formatMoney(f.custo_mensal)}</p>`}
<p>Evidências</p><ul>${evidence.join('')}</ul>${causes.length ? `<p>Causas possíveis</p><ul>${causes.join('')}</ul>` : ''}${actions.length ? `<p>Ações</p><ul>${actions.join('')}</ul>` : '<p>Sem ações</p>'}</article>`;
  });
  const direct = all
    .filter((a) => !a.achado_id)
    .map((a) => {
      const { origin, text } = describeEvidence(a, measurements);
      return actionHtml(a, `Origem: ${origin}. ${text}`);
    });
  return [
    `<h2>${e(diagnosticName(diagnostic, measurements[0]))}</h2><p>${TYPES[diagnostic.tipo].label} · ${formatDate(diagnostic.data)} · ${STATUSES[statusOf(measurements[0])]}</p>`,
    ...measurements.map((m) => measurementHtml(m, diagnostic.peso_consultor)),
    `<h3>Observações</h3>${observationHtml.join('') || '<p>Nenhuma.</p>'}`,
    `<h3>Problemas e ações</h3>${findingHtml.join('') || '<p>Nenhum.</p>'}`,
    direct.length ? `<h3>Ações de respostas e observações</h3><ul>${direct.join('')}</ul>` : '',
  ].join('\n');
}

/** Página completa e independente: abre sem internet e pode ser impressa. */
export function exportHtml(data: ClientData, photos: Record<string, string>, now = new Date()): string {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Diagnóstico: ${e(data.clientName)}</title><style>${STYLE}</style></head><body>
<h1>${e(data.clientName)}</h1><p class="m">Dados do Diagnóstico exportados em ${formatDateTime(now.toISOString())}</p>
${data.diagnostics.map((d) => diagnosticHtml(d, photos)).join('\n')}
</body></html>`;
}

export function exportFileName(clientName: string, date: string) {
  const slug = clientName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `diagnostico-${slug || 'cliente'}-${date}.html`;
}
