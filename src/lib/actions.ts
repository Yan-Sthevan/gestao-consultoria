import type { Consultoria, Encontro, Orcamento } from './types';
import { fimDoContrato, type Evento } from './schedule';
import { getDB, update, updateComDesfazer } from './store';
import { hoje } from './dates';
import { uid } from './format';

export const valorFinal = (o: Pick<Orcamento, 'valor' | 'desconto'>) => o.valor * (1 - (o.desconto || 0) / 100);
export const valorTotal = (o: Orcamento) => (o.tipoInvestimento === 'mensal' ? valorFinal(o) * (o.duracaoMeses || 1) : valorFinal(o));
export const valorMensalEquivalente = (o: Orcamento) => (o.tipoInvestimento === 'mensal' ? valorFinal(o) : valorFinal(o) / (o.duracaoMeses || 1));

export function salvarEncontro(ev: Pick<Evento, 'consultoria' | 'origem' | 'encontro'>, dados: Omit<Encontro, 'id' | 'consultoriaId' | 'origem'>) {
  update((d) => {
    if (ev.encontro) {
      const e = d.encontros.find((x) => x.id === ev.encontro!.id);
      if (e) Object.assign(e, dados);
    } else {
      d.encontros.push({ id: uid(), consultoriaId: ev.consultoria.id, origem: ev.origem, ...dados });
    }
  });
}

/** Devolve a função que desfaz. */
export function removerEncontro(id: string) {
  return updateComDesfazer((d) => {
    d.encontros = d.encontros.filter((e) => e.id !== id);
  });
}

export function proximoNumero() {
  const db = getDB();
  return `${hoje().slice(0, 4)}-${String(db.config.proximoNumero).padStart(3, '0')}`;
}

export function novoOrcamento(clienteId = ''): string {
  const id = uid();
  update((d) => {
    const cli = d.clientes.find((c) => c.id === clienteId);
    d.orcamentos.unshift({
      id,
      numero: `${hoje().slice(0, 4)}-${String(d.config.proximoNumero).padStart(3, '0')}`,
      clienteId,
      contatoNome: cli?.contatos[0]?.nome ?? '',
      titulo: 'Consultoria em gestão',
      data: hoje(),
      validadeDias: d.config.validadePadrao,
      contexto: '',
      objetivos: '',
      frentes: [],
      mostrarEtapas: true,
      mostrarNotaFormato: true,
      frequencia: 'semanal',
      encontrosHoras: 3,
      encontrosHoras2: 3,
      porte: -1,
      modalidade: 'presencial',
      duracaoMeses: 6,
      tipoInvestimento: 'mensal',
      valor: 0,
      desconto: 0,
      pagamento: d.config.pagamentoPadrao,
      condicoes: d.config.condicoesPadrao,
      status: 'rascunho',
      consultoriaId: '',
      atualizadoEm: hoje(),
    });
    d.config.proximoNumero += 1;
  });
  return id;
}

export function duplicarOrcamento(o: Orcamento): string {
  const id = uid();
  update((d) => {
    d.orcamentos.unshift({
      ...structuredClone(o),
      id,
      numero: `${hoje().slice(0, 4)}-${String(d.config.proximoNumero).padStart(3, '0')}`,
      data: hoje(),
      status: 'rascunho',
      consultoriaId: '',
      atualizadoEm: hoje(),
    });
    d.config.proximoNumero += 1;
  });
  return id;
}

/** Orçamento aprovado vira consultoria: escopo, frequência e valor vêm junto. */
export function converterEmConsultoria(o: Orcamento): string {
  const id = uid();
  update((d) => {
    const n = d.consultorias.length;
    const c: Consultoria = {
      id,
      clienteId: o.clienteId,
      titulo: o.titulo,
      status: 'planejada',
      inicio: hoje(),
      fim: '',
      meses: o.duracaoMeses || 6,
      frequencia: o.frequencia,
      diaSemana: 2,
      diaSemana2: 4,
      semanaDoMes: 1,
      horario: '09:00',
      duracaoH: o.encontrosHoras,
      duracaoH2: o.encontrosHoras2 ?? o.encontrosHoras,
      modalidade: o.modalidade,
      escopo: o.frentes.flatMap((f) => f.itens.map((texto) => ({ id: uid(), frente: f.frente, texto, feito: false }))),
      valorMensal: Math.round(valorMensalEquivalente(o) * 100) / 100,
      diaVencimento: 10,
      orcamentoId: o.id,
      notas: '',
      cor: n % 8,
      linkKpi: '',
    };
    c.fim = fimDoContrato(c);
    d.consultorias.push(c);
    const orc = d.orcamentos.find((x) => x.id === o.id);
    if (orc) {
      orc.status = 'aprovado';
      orc.consultoriaId = id;
    }
    const cli = d.clientes.find((x) => x.id === o.clienteId);
    if (cli) cli.status = 'ativo';
  });
  return id;
}
