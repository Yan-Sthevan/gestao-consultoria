import type { Cliente, Consultoria, DB, Encontro, Orcamento, Pagamento } from './types';
import { CONFIG_PADRAO } from './catalog';
import { addDays, addMonths, hoje, mesKey, startOfWeek } from './dates';
import { uid } from './format';

// Empresas fictícias, só para ver o app funcionando. "Configurações → Dados" limpa tudo.
export function dadosExemplo(): DB {
  const h = hoje();
  const seg = startOfWeek(h);
  const contato = (nome: string, cargo: string, email: string, telefone: string) => ({ id: uid(), nome, cargo, email, telefone });

  const clientes: Cliente[] = [
    {
      id: uid(), nome: 'Metalúrgica Vale Verde', razaoSocial: 'Vale Verde Indústria Metalúrgica Ltda', cnpj: '', segmento: 'Indústria metalúrgica',
      cidade: 'Chapecó · SC', funcionarios: '85', status: 'ativo', observacoes: 'Dono quer sair da operação em 2027. Filho assume o comercial.',
      contatos: [contato('Carlos Menegatti', 'Sócio-diretor', 'carlos@exemplo.com', '(49) 99999-0001'), contato('Juliana Prado', 'Financeiro', 'financeiro@exemplo.com', '(49) 99999-0002')],
      criadoEm: addMonths(h, -4),
    },
    {
      id: uid(), nome: 'Casa Nogara Móveis', razaoSocial: 'Nogara Comércio de Móveis Ltda', cnpj: '', segmento: 'Varejo de móveis',
      cidade: 'Xanxerê · SC', funcionarios: '32', status: 'ativo', observacoes: 'Três lojas. Comercial sem rotina de acompanhamento.',
      contatos: [contato('Renata Nogara', 'Proprietária', 'renata@exemplo.com', '(49) 99999-0003')],
      criadoEm: addMonths(h, -3),
    },
    {
      id: uid(), nome: 'Agro Serra Alta', razaoSocial: 'Serra Alta Insumos Agrícolas Ltda', cnpj: '', segmento: 'Distribuição de insumos',
      cidade: 'Concórdia · SC', funcionarios: '48', status: 'ativo', observacoes: '',
      contatos: [contato('Marcos Dallagnol', 'Diretor', 'marcos@exemplo.com', '(49) 99999-0004')],
      criadoEm: addMonths(h, -2),
    },
    {
      id: uid(), nome: 'Transportes Rota Sul', razaoSocial: 'Rota Sul Logística Ltda', cnpj: '', segmento: 'Logística',
      cidade: 'Chapecó · SC', funcionarios: '120', status: 'prospect', observacoes: 'Indicação da Vale Verde. Conversa inicial feita.',
      contatos: [contato('Paulo Rigo', 'Sócio', 'paulo@exemplo.com', '(49) 99999-0005')],
      criadoEm: addDays(h, -12),
    },
  ];
  const [vv, nog, agro, rota] = clientes;

  const item = (frente: Consultoria['escopo'][number]['frente'], texto: string, feito = false) => ({ id: uid(), frente, texto, feito });

  const consultorias: Consultoria[] = [
    {
      id: uid(), clienteId: vv.id, titulo: 'Estruturação da gestão', status: 'andamento',
      inicio: addMonths(h, -4), fim: addMonths(h, 8), frequencia: 'semanal', diaSemana: 2, semanaDoMes: 1,
      horario: '08:30', duracaoH: 4, modalidade: 'presencial', valorMensal: 7500, diaVencimento: 10, orcamentoId: '', linkKpi: '', cor: 0,
      notas: 'Reunião de diretoria toda terça depois do encontro.',
      escopo: [
        item('estrategia', 'Diagnóstico da empresa e do mercado', true),
        item('estrategia', 'Planejamento estratégico 2027 em uma página', true),
        item('gestao', 'DRE gerencial e fluxo de caixa', true),
        item('gestao', 'Ponto de equilíbrio e margem por linha de produto'),
        item('gestao', 'Organograma, cargos e descrições de função'),
        item('operacional', 'Indicadores de produção por setor'),
        item('operacional', 'Rotina semanal com os líderes de setor'),
      ],
    },
    {
      id: uid(), clienteId: nog.id, titulo: 'Comercial previsível', status: 'andamento',
      inicio: addMonths(h, -3), fim: addMonths(h, 3), frequencia: 'quinzenal', diaSemana: 4, semanaDoMes: 1,
      horario: '14:00', duracaoH: 3, modalidade: 'presencial', valorMensal: 4200, diaVencimento: 15, orcamentoId: '', linkKpi: '', cor: 1,
      notas: '',
      escopo: [
        item('comercial', 'Indicadores do funil e taxa de conversão por loja', true),
        item('comercial', 'Implantação do CRM', true),
        item('comercial', 'Política comercial, descontos e comissões'),
        item('comercial', 'Rotina de acompanhamento da equipe de vendas'),
      ],
    },
    {
      id: uid(), clienteId: agro.id, titulo: 'Acompanhamento mensal', status: 'andamento',
      inicio: addMonths(h, -2), fim: '', frequencia: 'mensal', diaSemana: 3, semanaDoMes: 1,
      horario: '09:00', duracaoH: 3, modalidade: 'online', valorMensal: 2800, diaVencimento: 5, orcamentoId: '', linkKpi: '', cor: 2,
      notas: 'Revisão dos números do mês anterior com o diretor.',
      escopo: [
        item('gestao', 'DRE mensal comentada', true),
        item('estrategia', 'Metas e prioridades do trimestre'),
        item('tecnologia', 'Painel de indicadores sem planilha manual'),
      ],
    },
  ];
  const [cVV, cNog, cAgro] = consultorias;

  // Encontros registrados no passado recente
  const encontros: Encontro[] = [];
  const terca = addDays(seg, 1);
  for (let i = 1; i <= 3; i++) {
    const d = addDays(terca, -7 * i);
    encontros.push({
      id: uid(), consultoriaId: cVV.id, origem: d, data: d, horario: cVV.horario, status: 'realizado',
      pauta: i === 1 ? 'Fechamento da DRE de novembro' : 'Revisão do organograma',
      notas: i === 1 ? 'Margem da linha de estruturas abaixo do esperado. Revisar custo de solda.' : 'Definidos 4 líderes de setor.',
      proximosPassos: i === 1 ? 'Juliana envia custos por centro até sexta.' : '',
    });
  }

  const pagamentos: Pagamento[] = [];
  for (const c of consultorias) {
    for (let i = 0; i <= 4; i++) {
      const comp = mesKey(addMonths(h, -i));
      if (comp < mesKey(c.inicio)) continue;
      const venc = `${comp}-${String(c.diaVencimento).padStart(2, '0')}`;
      if (venc >= h) continue;
      pagamentos.push({ id: uid(), consultoriaId: c.id, competencia: comp, valor: c.valorMensal, pagoEm: `${comp}-${String(c.diaVencimento).padStart(2, '0')}` });
    }
  }
  // uma em atraso para ver o alerta
  const pAgro = pagamentos.find((p) => p.consultoriaId === cAgro.id && p.competencia === mesKey(addMonths(h, -1)));
  if (pAgro) pAgro.pagoEm = '';

  const config = structuredClone(CONFIG_PADRAO);
  const orcamentos: Orcamento[] = [
    {
      id: uid(), numero: `${h.slice(0, 4)}-003`, clienteId: rota.id, contatoNome: 'Paulo Rigo', titulo: 'Gestão e operação',
      data: addDays(h, -5), validadeDias: 15,
      contexto:
        'A Rota Sul cresceu rápido nos últimos três anos e os processos não acompanharam. Hoje boa parte das decisões passa pelos sócios, e os números do mês só ficam claros semanas depois do fechamento.',
      objetivos: 'Ter a DRE gerencial fechada até o dia 10 de cada mês\nDefinir responsáveis e indicadores para cada setor da operação\nReduzir a dependência dos sócios no dia a dia',
      frentes: [
        { frente: 'gestao', itens: ['DRE gerencial e fluxo de caixa que o dono entende', 'Organograma, cargos e descrições de função'] },
        { frente: 'operacional', itens: ['Criação de rotinas da operação', 'Indicadores voltados à produção ou prestação de serviço', 'Acompanhamento com os responsáveis de cada setor'] },
      ],
      mostrarEtapas: true, frequencia: 'semanal', encontrosHoras: 4, modalidade: 'presencial', duracaoMeses: 6,
      tipoInvestimento: 'mensal', valor: 6800, desconto: 0, pagamento: config.pagamentoPadrao, condicoes: config.condicoesPadrao,
      status: 'enviado', consultoriaId: '', atualizadoEm: addDays(h, -5),
    },
    {
      id: uid(), numero: `${h.slice(0, 4)}-002`, clienteId: agro.id, contatoNome: 'Marcos Dallagnol', titulo: 'Acompanhamento mensal',
      data: addMonths(h, -2), validadeDias: 15, contexto: '', objetivos: '',
      frentes: [{ frente: 'gestao', itens: ['DRE gerencial e fluxo de caixa que o dono entende'] }],
      mostrarEtapas: false, frequencia: 'mensal', encontrosHoras: 3, modalidade: 'online', duracaoMeses: 12,
      tipoInvestimento: 'mensal', valor: 2800, desconto: 0, pagamento: config.pagamentoPadrao, condicoes: config.condicoesPadrao,
      status: 'aprovado', consultoriaId: cAgro.id, atualizadoEm: addMonths(h, -2),
    },
    {
      id: uid(), numero: `${h.slice(0, 4)}-001`, clienteId: nog.id, contatoNome: 'Renata Nogara', titulo: 'Comercial previsível',
      data: addMonths(h, -3), validadeDias: 15, contexto: '', objetivos: '',
      frentes: [{ frente: 'comercial', itens: config.catalogo.comercial.itens }],
      mostrarEtapas: true, frequencia: 'quinzenal', encontrosHoras: 3, modalidade: 'presencial', duracaoMeses: 6,
      tipoInvestimento: 'mensal', valor: 4200, desconto: 0, pagamento: config.pagamentoPadrao, condicoes: config.condicoesPadrao,
      status: 'aprovado', consultoriaId: cNog.id, atualizadoEm: addMonths(h, -3),
    },
  ];
  cAgro.orcamentoId = orcamentos[1].id;
  cNog.orcamentoId = orcamentos[2].id;
  config.proximoNumero = 4;

  return { versao: 1, exemplo: true, clientes, consultorias, encontros, pagamentos, orcamentos, config };
}
