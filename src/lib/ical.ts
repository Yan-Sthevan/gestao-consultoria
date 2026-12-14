import type { Consultoria, DB, Encontro } from './types';
import { addDays, addMonths, fromISO, hoje, pad } from './dates';
import { ocorrencias, textoFrequencia } from './schedule';
import { MODALIDADE_LABEL } from './catalog';

// iCalendar (RFC 5545). Cada consultoria vira UM evento recorrente (RRULE);
// encontros cancelados viram EXDATE e encontros registrados ou remarcados viram
// exceções (RECURRENCE-ID) do mesmo evento. Assim o Google Agenda, o Apple
// Calendário e o Outlook mostram a série inteira e atualizam pelo UID.

const TZ = 'America/Sao_Paulo';
const DOMINIO = 'yb-gestao';
const DIA_ICS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  `TZID:${TZ}`,
  'BEGIN:STANDARD',
  'DTSTART:19700101T000000',
  'TZOFFSETFROM:-0300',
  'TZOFFSETTO:-0300',
  'TZNAME:-03',
  'END:STANDARD',
  'END:VTIMEZONE',
];

const texto = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Dobra linhas em 75 bytes, sem partir caracteres UTF-8. */
function dobrar(linha: string) {
  const enc = new TextEncoder();
  if (enc.encode(linha).length <= 75) return linha;
  const partes: string[] = [];
  let atual = '';
  let bytes = 0;
  for (const ch of linha) {
    const b = enc.encode(ch).length;
    const limite = partes.length ? 74 : 75; // continuação começa com espaço
    if (bytes + b > limite) {
      partes.push(atual);
      atual = '';
      bytes = 0;
    }
    atual += ch;
    bytes += b;
  }
  partes.push(atual);
  return partes.join('\r\n ');
}

const local = (data: string, hora: string) => `${data.replace(/-/g, '')}T${(hora || '09:00').replace(':', '')}00`;

function fimLocal(data: string, hora: string, horas: number) {
  const [h, m] = (hora || '09:00').split(':').map(Number);
  const d = fromISO(data);
  d.setHours(h, m + Math.round((horas || 1) * 60), 0, 0);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
}

const agoraUTC = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

/** 23:59:59 em Brasília do dia dado, em UTC (exigido pelo UNTIL quando há TZID). */
const ateUTC = (data: string) => `${addDays(data, 1).replace(/-/g, '')}T025959Z`;

function regra(c: Consultoria, ultimo: string) {
  const dia = DIA_ICS[c.diaSemana];
  let r =
    c.frequencia === 'semanal'
      ? `FREQ=WEEKLY;BYDAY=${dia}`
      : c.frequencia === 'quinzenal'
        ? `FREQ=WEEKLY;INTERVAL=2;BYDAY=${dia}`
        : `FREQ=MONTHLY;BYDAY=${c.semanaDoMes >= 5 ? -1 : c.semanaDoMes}${dia}`;
  if (ultimo) r += `;UNTIL=${ateUTC(ultimo)}`;
  return r;
}

/** Último dia em que a série pode ter encontros ('' = sem fim). */
function ultimoDia(c: Consultoria) {
  if (c.status === 'pausada') {
    const ontem = addDays(hoje(), -1);
    return c.fim && c.fim < ontem ? c.fim : ontem;
  }
  return c.fim;
}

export function gerarICS(db: DB, consultoriaId?: string): string {
  const stamp = agoraUTC();
  const L: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${db.config.nome}//YB Gestão//PT-BR`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${texto(`Consultorias · ${db.config.nome}`)}`,
    `X-WR-TIMEZONE:${TZ}`,
    ...VTIMEZONE,
  ];

  const lista = db.consultorias.filter((c) => !consultoriaId || c.id === consultoriaId);
  for (const c of lista) {
    const cli = db.clientes.find((x) => x.id === c.clienteId);
    const resumo = `${cli?.nome ?? 'Cliente'} · ${c.titulo}`;
    const lugar = c.modalidade === 'online' ? 'Online' : cli?.cidade ?? '';
    const base = [c.titulo, `${MODALIDADE_LABEL[c.modalidade]} · ${c.duracaoH}h`, textoFrequencia(c)].join('\n');
    const uid = `consultoria-${c.id}@${DOMINIO}`;
    const encontros = db.encontros.filter((e) => e.consultoriaId === c.id);

    const ultimo = ultimoDia(c);
    const semSerie = (c.status === 'concluida' && !c.fim) || (ultimo && ultimo < c.inicio);
    // primeira ocorrência real (DTSTART precisa cair na regra)
    const janela = c.frequencia === 'mensal' ? addMonths(c.inicio, 2) : addDays(c.inicio, 21);
    const primeira = semSerie ? '' : ocorrencias({ ...c, status: 'andamento', fim: ultimo }, c.inicio, janela)[0] ?? '';
    const validas = new Set(primeira ? ocorrencias({ ...c, status: 'andamento', fim: ultimo }, c.inicio, ultimo || addMonths(hoje(), 60)) : []);

    const evento = (props: string[]) => L.push('BEGIN:VEVENT', ...props, 'END:VEVENT');
    const comum = (data: string, hora: string, desc: string) => [
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${TZ}:${local(data, hora)}`,
      `DTEND;TZID=${TZ}:${fimLocal(data, hora, c.duracaoH)}`,
      `SUMMARY:${texto(resumo)}`,
      ...(lugar ? [`LOCATION:${texto(lugar)}`] : []),
      `DESCRIPTION:${texto(desc)}`,
      'CATEGORIES:Consultoria',
      'TRANSP:OPAQUE',
    ];
    const descEncontro = (e: Encontro) =>
      [
        base,
        e.status === 'realizado' ? '\nRealizado' : '',
        e.pauta && `\nPauta: ${e.pauta}`,
        e.notas && `\nAnotações: ${e.notas}`,
        e.proximosPassos && `\nPróximos passos: ${e.proximosPassos}`,
      ]
        .filter(Boolean)
        .join('\n');

    if (primeira) {
      const exdates = encontros.filter((e) => e.origem && validas.has(e.origem) && e.status === 'cancelado').map((e) => local(e.origem, c.horario));
      evento([
        `UID:${uid}`,
        ...comum(primeira, c.horario, base),
        `RRULE:${regra(c, ultimo)}`,
        ...(exdates.length ? [`EXDATE;TZID=${TZ}:${exdates.join(',')}`] : []),
      ]);
    }

    for (const e of encontros) {
      const daSerie = primeira && e.origem && validas.has(e.origem);
      if (daSerie && e.status === 'cancelado') continue; // já está no EXDATE
      if (!daSerie && e.status === 'cancelado') continue;
      if (daSerie) {
        evento([`UID:${uid}`, `RECURRENCE-ID;TZID=${TZ}:${local(e.origem, c.horario)}`, ...comum(e.data, e.horario || c.horario, descEncontro(e))]);
      } else {
        // encontro extra (ou de uma regra antiga): evento avulso
        evento([`UID:encontro-${e.id}@${DOMINIO}`, ...comum(e.data, e.horario || c.horario, descEncontro(e))]);
      }
    }
  }

  L.push('END:VCALENDAR');
  return L.map(dobrar).join('\r\n') + '\r\n';
}

export function baixarICS(db: DB, consultoriaId?: string) {
  const c = consultoriaId ? db.consultorias.find((x) => x.id === consultoriaId) : undefined;
  const cli = c && db.clientes.find((x) => x.id === c.clienteId);
  const nome = c ? `consultoria-${(cli?.nome ?? c.titulo).toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}` : 'consultorias-yb';
  const blob = new Blob([gerarICS(db, consultoriaId)], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${nome}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

