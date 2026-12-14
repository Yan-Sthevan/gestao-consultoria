import type { Cliente, Consultoria, DB, Encontro, Pagamento } from './types';
import { addDays, addMonths, diasNoMes, diffDays, DIAS, fromISO, hoje, mesKey, pad, toISO, weekday } from './dates';
import { ENCONTROS_POR_MES } from './horas';

/** n-ésimo dia da semana do mês (n = 5 → último). */
export function nthWeekday(ano: number, mes0: number, dia: number, n: number): string {
  if (n >= 5) {
    const d = new Date(ano, mes0, diasNoMes(ano, mes0));
    while (d.getDay() !== dia) d.setDate(d.getDate() - 1);
    return toISO(d);
  }
  const d = new Date(ano, mes0, 1);
  while (d.getDay() !== dia) d.setDate(d.getDate() + 1);
  d.setDate(d.getDate() + (n - 1) * 7);
  return toISO(d);
}

/** Datas programadas pela frequência da consultoria dentro de [de, ate]. */
export function ocorrencias(c: Consultoria, de: string, ate: string): string[] {
  if (!c.inicio) return [];
  const ini = c.inicio > de ? c.inicio : de;
  let fim = c.fim && c.fim < ate ? c.fim : ate;
  // pausada: mantém o histórico, não projeta nada daqui pra frente
  if (c.status === 'pausada') {
    const ontem = addDays(hoje(), -1);
    if (ontem < fim) fim = ontem;
  }
  if (c.status === 'concluida' && !c.fim) return [];
  if (ini > fim) return [];

  if (c.frequencia === 'duas') {
    const datas = [...ocorrencias({ ...c, frequencia: 'semanal' }, de, ate), ...ocorrencias({ ...c, frequencia: 'semanal', diaSemana: c.diaSemana2 }, de, ate)];
    return [...new Set(datas)].sort();
  }

  const out: string[] = [];
  if (c.frequencia === 'mensal') {
    const d = fromISO(ini);
    let ano = d.getFullYear();
    let mes = d.getMonth();
    for (let i = 0; i < 240; i++) {
      const data = nthWeekday(ano, mes, c.diaSemana, c.semanaDoMes);
      if (data > fim) break;
      if (data >= ini) out.push(data);
      mes++;
      if (mes > 11) {
        mes = 0;
        ano++;
      }
    }
    return out;
  }

  const passo = c.frequencia === 'semanal' ? 7 : 14;
  let primeira = c.inicio;
  while (weekday(primeira) !== c.diaSemana) primeira = addDays(primeira, 1);
  let d = primeira;
  if (d < ini) d = addDays(d, Math.ceil(diffDays(d, ini) / passo) * passo);
  while (d <= fim) {
    out.push(d);
    d = addDays(d, passo);
  }
  return out;
}

type Programacao = Pick<Consultoria, 'inicio' | 'frequencia' | 'diaSemana' | 'diaSemana2' | 'semanaDoMes' | 'meses'>;

/** Nº de encontros do contrato: 4 semanas por mês × meses, como no cálculo de horas e valores do orçamento. */
export const totalEncontros = (c: Programacao) => Math.max(1, Math.round(ENCONTROS_POR_MES[c.frequencia] * (c.meses || 1)));

/** Datas de todos os encontros do contrato, a partir do início. */
export function datasDoContrato(c: Programacao): string[] {
  if (!c.inicio) return [];
  const base = { ...c, status: 'andamento', fim: '' } as Consultoria;
  return ocorrencias(base, c.inicio, addMonths(c.inicio, (c.meses || 1) + 3)).slice(0, totalEncontros(c));
}

/** Término = dia do último encontro do contrato. */
export const fimDoContrato = (c: Programacao) => datasDoContrato(c).at(-1) ?? (c.inicio ? addMonths(c.inicio, c.meses || 1) : '');

/** Término em vigor: calculado pelo contrato; numa consultoria concluída vale a data gravada. */
export const fimEmVigor = (c: Consultoria) => (c.status === 'concluida' && c.fim ? c.fim : c.meses && c.inicio ? fimDoContrato(c) : c.fim);

/** Meses entre duas datas (para contratos antigos, que tinham só o término). */
export const mesesEntre = (a: string, b: string) => Math.max(1, Math.round(diffDays(a, b) / 30.44));

export type SituacaoEvento = 'previsto' | 'realizado' | 'cancelado' | 'pendente';

export interface Evento {
  chave: string;
  consultoria: Consultoria;
  cliente?: Cliente;
  data: string;
  horario: string;
  origem: string;
  situacao: SituacaoEvento;
  remarcado: boolean;
  encontro?: Encontro;
}

function situacao(data: string, e?: Encontro): SituacaoEvento {
  if (e && e.status !== 'previsto') return e.status;
  return data < hoje() ? 'pendente' : 'previsto';
}

/** Agenda combinada: ocorrências da frequência + encontros registrados/remarcados/extras. */
export function agenda(db: DB, de: string, ate: string, consultoriaId?: string): Evento[] {
  const eventos: Evento[] = [];
  const clientes = new Map(db.clientes.map((c) => [c.id, c]));
  const lista = consultoriaId ? db.consultorias.filter((c) => c.id === consultoriaId) : db.consultorias;
  const ids = new Set(lista.map((c) => c.id));
  const registrados = new Set(db.encontros.filter((e) => e.origem).map((e) => `${e.consultoriaId}|${e.origem}`));

  for (const c of lista) {
    for (const data of ocorrencias(c, de, ate)) {
      if (registrados.has(`${c.id}|${data}`)) continue;
      eventos.push({
        chave: `${c.id}|${data}`,
        consultoria: c,
        cliente: clientes.get(c.clienteId),
        data,
        horario: c.horario,
        origem: data,
        situacao: situacao(data),
        remarcado: false,
      });
    }
  }
  const porId = new Map(db.consultorias.map((c) => [c.id, c]));
  for (const e of db.encontros) {
    if (!ids.has(e.consultoriaId) || e.data < de || e.data > ate) continue;
    const c = porId.get(e.consultoriaId)!;
    eventos.push({
      chave: e.id,
      consultoria: c,
      cliente: clientes.get(c.clienteId),
      data: e.data,
      horario: e.horario || c.horario,
      origem: e.origem,
      situacao: situacao(e.data, e),
      remarcado: !!e.origem && e.origem !== e.data,
      encontro: e,
    });
  }
  return eventos.sort((a, b) => (a.data + a.horario).localeCompare(b.data + b.horario));
}

export function textoFrequencia(c: Pick<Consultoria, 'frequencia' | 'diaSemana' | 'diaSemana2' | 'semanaDoMes' | 'horario'>) {
  const dia = DIAS[c.diaSemana];
  const masc = c.diaSemana === 0 || c.diaSemana === 6;
  const hora = c.horario ? ` · ${c.horario}` : '';
  if (c.frequencia === 'duas') {
    const [a, b] = [c.diaSemana, c.diaSemana2].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)); // segunda primeiro
    return a === b ? `${masc ? 'Todo' : 'Toda'} ${dia}${hora}` : `${a === 0 || a === 6 ? 'Todo' : 'Toda'} ${DIAS[a]} e ${DIAS[b]}${hora}`;
  }
  if (c.frequencia === 'semanal') return `${masc ? 'Todo' : 'Toda'} ${dia}${hora}`;
  if (c.frequencia === 'quinzenal') return `${dia[0].toUpperCase() + dia.slice(1)}, a cada 15 dias${hora}`;
  const ord = c.semanaDoMes >= 5 ? (masc ? 'Último' : 'Última') : `${c.semanaDoMes}${masc ? 'º' : 'ª'}`;
  return `${ord} ${dia} do mês${hora}`;
}

export function progresso(c: Consultoria) {
  const total = c.escopo.length;
  const feitos = c.escopo.filter((i) => i.feito).length;
  return { total, feitos, pct: total ? Math.round((feitos / total) * 100) : 0 };
}

export interface Cobranca {
  chave: string;
  consultoria: Consultoria;
  cliente?: Cliente;
  competencia: string;
  vencimento: string;
  valor: number;
  pagamento?: Pagamento;
  situacao: 'pago' | 'aberto' | 'atrasado';
}

/** Mensalidades da competência (YYYY-MM), geradas pelo valor mensal das consultorias. */
export function cobrancas(db: DB, competencia: string): Cobranca[] {
  const [ano, mes] = competencia.split('-').map(Number);
  const clientes = new Map(db.clientes.map((c) => [c.id, c]));
  const out: Cobranca[] = [];
  for (const c of db.consultorias) {
    const pg = db.pagamentos.find((p) => p.consultoriaId === c.id && p.competencia === competencia);
    const dentro =
      c.valorMensal > 0 &&
      c.inicio &&
      mesKey(c.inicio) <= competencia &&
      (!c.fim || mesKey(c.fim) >= competencia) &&
      // uma mensalidade por mês de contrato, a partir do mês de início
      (!c.meses || competencia < mesKey(addMonths(`${mesKey(c.inicio)}-01`, c.meses))) &&
      c.status !== 'planejada' &&
      (c.status !== 'pausada' || competencia < mesKey(hoje()));
    if (!dentro && !pg) continue;
    const dia = Math.min(c.diaVencimento || 10, diasNoMes(ano, mes - 1));
    const vencimento = `${competencia}-${pad(dia)}`;
    const pago = !!pg?.pagoEm;
    out.push({
      chave: `${c.id}|${competencia}`,
      consultoria: c,
      cliente: clientes.get(c.clienteId),
      competencia,
      vencimento,
      valor: pg ? pg.valor : c.valorMensal,
      pagamento: pg,
      situacao: pago ? 'pago' : vencimento < hoje() ? 'atrasado' : 'aberto',
    });
  }
  return out.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

/** Mensalidades vencidas e não pagas, nos últimos 12 meses. */
export function atrasadas(db: DB): Cobranca[] {
  const out: Cobranca[] = [];
  const d = fromISO(hoje());
  for (let i = 0; i < 12; i++) {
    const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    out.push(...cobrancas(db, k).filter((c) => c.situacao === 'atrasado'));
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
  }
  return out;
}

/** Horas do encontro programado para aquela data: no 2º dia da semana (frequência 'duas') vale a duração do 2º dia. */
export function horasNoDia(c: Pick<Consultoria, 'frequencia' | 'diaSemana' | 'diaSemana2' | 'duracaoH' | 'duracaoH2'>, data: string) {
  const segundo = c.frequencia === 'duas' && c.diaSemana2 !== c.diaSemana && !!data && weekday(data) === c.diaSemana2;
  return segundo ? c.duracaoH2 ?? c.duracaoH : c.duracaoH;
}

/** "3h cada" ou, com dias de tamanhos diferentes, "6h na terça e 3h na quinta" */
export function textoHoras(c: Pick<Consultoria, 'frequencia' | 'diaSemana' | 'diaSemana2' | 'duracaoH' | 'duracaoH2'>) {
  if (c.frequencia !== 'duas' || c.diaSemana === c.diaSemana2 || (c.duracaoH2 ?? c.duracaoH) === c.duracaoH) return `${c.duracaoH}h cada`;
  return `${c.duracaoH}h ${c.diaSemana === 0 || c.diaSemana === 6 ? 'no' : 'na'} ${DIAS[c.diaSemana]} e ${c.duracaoH2}h ${c.diaSemana2 === 0 || c.diaSemana2 === 6 ? 'no' : 'na'} ${DIAS[c.diaSemana2]}`;
}
