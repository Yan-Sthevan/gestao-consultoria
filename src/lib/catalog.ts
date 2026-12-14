import type { Categoria, Config, FaixaPorte, Frequencia, Modalidade } from './types';

// Categorias e itens que aparecem ao montar orçamentos e o escopo das consultorias.
// Este é o padrão; cada conta edita o seu em Configurações.
// Cada item vem com as horas estimadas para uma empresa pequena (até 10 funcionários).
const cat = (id: string, nome: string, resumo: string, itens: [string, number][]): Categoria => ({
  id,
  nome,
  resumo,
  itens: itens.map(([t]) => t),
  horas: Object.fromEntries(itens),
});

export const CATALOGO_PADRAO: Categoria[] = [
  cat('estrategia', 'Estratégia', 'Para onde a empresa vai e o que deixar de fazer.', [
    ['Diagnóstico da empresa', 16],
    ['Análise de mercado e concorrência', 8],
    ['Missão, visão e valores', 4],
    ['Análise SWOT', 4],
    ['Planejamento estratégico anual', 16],
    ['Metas e prioridades por trimestre', 8],
    ['Plano de ação com responsáveis e prazos', 8],
    ['Portfólio de produtos e serviços', 8],
    ['Expansão de mercados e canais', 12],
    ['Viabilidade de novos investimentos', 12],
  ]),
  cat('financeiro', 'Financeiro', 'Saber onde a empresa ganha e perde dinheiro.', [
    ['DRE gerencial', 12],
    ['Fluxo de caixa', 12],
    ['Orçamento anual', 16],
    ['Plano de contas gerencial', 8],
    ['Custos e ponto de equilíbrio', 12],
    ['Margem por produto ou serviço', 12],
    ['Formação de preço', 12],
    ['Capital de giro e endividamento', 8],
    ['Contas a pagar e a receber', 8],
    ['Painel de indicadores financeiros', 12],
  ]),
  cat('pessoas', 'Pessoas', 'A pessoa certa no lugar certo, sabendo o que se espera dela.', [
    ['Organograma', 4],
    ['Cargos e descrições de função', 12],
    ['Plano de cargos e salários', 24],
    ['Recrutamento e seleção', 8],
    ['Onboarding de colaboradores', 8],
    ['Avaliação de desempenho', 16],
    ['Remuneração variável', 12],
    ['Plano de treinamento', 8],
    ['Pesquisa de clima', 8],
    ['Desenvolvimento de líderes', 16],
  ]),
  cat('comercial', 'Comercial', 'Vender mais com previsibilidade.', [
    ['Política comercial', 8],
    ['Implantação de CRM', 16],
    ['Definição de margens', 8],
    ['Política de descontos', 4],
    ['Comissionamento', 8],
    ['Metas por vendedor', 8],
    ['Funil de vendas e conversão', 8],
    ['Processo de vendas', 12],
    ['Roteiro de atendimento', 8],
    ['Carteira de clientes (curva ABC)', 6],
    ['Pós-venda e recompra', 8],
    ['Rotina com a equipe de vendas', 12],
  ]),
  cat('marketing', 'Marketing', 'Ser lembrado e gerar contatos de forma constante.', [
    ['Posicionamento e público-alvo', 8],
    ['Identidade visual e da marca', 8],
    ['Site e presença digital', 8],
    ['Redes sociais', 8],
    ['Geração de leads', 12],
    ['Calendário de campanhas', 6],
    ['Materiais de venda (catálogo, apresentação)', 8],
    ['Indicadores de marketing', 6],
  ]),
  cat('operacoes', 'Operações', 'A rotina funcionando sem depender do dono.', [
    ['Mapeamento de processos', 24],
    ['Procedimentos operacionais (POPs)', 16],
    ['Rotinas por setor', 12],
    ['Indicadores de produção ou serviço', 12],
    ['Planejamento e controle da produção (PCP)', 24],
    ['Qualidade e retrabalho', 12],
    ['Redução de desperdícios', 12],
    ['Layout e fluxo produtivo', 12],
    ['Programa 5S', 16],
    ['Reunião diária com líderes', 8],
  ]),
  cat('compras', 'Compras e estoque', 'Comprar bem e ter o que precisa, sem dinheiro parado.', [
    ['Política de compras', 8],
    ['Cadastro e avaliação de fornecedores', 8],
    ['Cotação e negociação', 8],
    ['Gestão de estoque', 16],
    ['Estoque mínimo e ponto de pedido', 8],
    ['Inventário e acuracidade', 12],
    ['Curva ABC de materiais', 6],
  ]),
  cat('tecnologia', 'Tecnologia', 'Menos trabalho repetitivo e informação na hora.', [
    ['Mapeamento de automações', 8],
    ['Escolha ou troca de ERP', 16],
    ['Integração com ERP', 16],
    ['Aplicativo sob medida', 24],
    ['Painel de indicadores (BI)', 16],
    ['Relatórios automáticos', 8],
    ['Checklists e formulários digitais', 8],
    ['Inteligência artificial no dia a dia', 8],
    ['Segurança e backup de dados', 4],
  ]),
  cat('governanca', 'Governança', 'Decisões claras entre sócios e uma empresa preparada para o futuro.', [
    ['Acordo de sócios', 12],
    ['Conselho consultivo', 12],
    ['Reunião mensal de resultados', 12],
    ['Planejamento de sucessão', 16],
    ['Separação entre pessoa física e empresa', 8],
    ['Calendário de obrigações e prazos', 4],
  ]),
];

/** Categoria pelo id. Se ela foi apagada do catálogo, os itens antigos continuam aparecendo, em "Outros". */
export const categoria = (c: Config, id: string): Categoria =>
  c.catalogo.find((x) => x.id === id) ?? { id, nome: 'Outros', resumo: '', itens: [], horas: {} };

/** Ids na ordem do catálogo; os que não estão mais no catálogo vão para o fim. */
export const ordenarCategorias = (c: Config, ids: Iterable<string>) => {
  const usados = new Set(ids);
  return [...c.catalogo.map((x) => x.id).filter((id) => usados.has(id)), ...[...usados].filter((id) => !c.catalogo.some((x) => x.id === id))];
};

/** Antes eram 5 frentes fixas (as do site). Converte os ids antigos para as categorias novas. */
const DE_PESSOAS = /organograma|cargo|salari|fun[cç][aã]o|desempenho|onboarding|colaborador|equipe|lideran|recrut|treinament|pessoa/i;
export const categoriaNova = (id: string, texto: string) =>
  id === 'gestao' ? (DE_PESSOAS.test(texto) ? 'pessoas' : 'financeiro') : id === 'operacional' ? 'operacoes' : id;

export const ETAPAS = [
  { nome: 'Diagnóstico', texto: 'Conversas com o dono e a equipe, e uma análise dos números para entender onde está o problema de verdade.' },
  { nome: 'Plano', texto: 'Prioridades claras, com responsáveis e prazos, num aplicativo exclusivo da sua empresa.' },
  { nome: 'Execução', texto: 'Presença na empresa, lado a lado com a equipe, para tirar o plano do papel.' },
  { nome: 'Acompanhamento', texto: 'Acompanhamento dos números para medir o avanço e ajustar a rota sempre que necessário.' },
];


export const FREQUENCIA_LABEL: Record<Frequencia, string> = {
  duas: '2× por semana',
  semanal: 'Semanal',
  quinzenal: 'Quinzenal',
  mensal: 'Mensal',
};

/** Até 10 funcionários, de 11 a 20, acima de 20 */
export const FAIXAS_PADRAO: FaixaPorte[] = [
  { ate: 10, fator: 1 },
  { ate: 20, fator: 1.3 },
  { ate: null, fator: 1.6 },
];

export const MODALIDADE_LABEL: Record<Modalidade, string> = {
  presencial: 'Presencial',
  online: 'Online',
  hibrido: 'Híbrido',
};

// Cores das consultorias no calendário: tons sóbrios que convivem com o cobre do site
export const CORES = ['#B5643C', '#1F6B72', '#5B6B2F', '#6B3F5E', '#3B4A6B', '#9A6B1E', '#7A4B3A', '#2F5D50'];

export const CONFIG_PADRAO: Config = {
  nome: 'Yan Begnini',
  assinatura: 'Estratégia e Gestão',
  cnpj: '',
  email: 'contato@yan.pro.br',
  whatsapp: '(49) 99983-4104',
  cidade: 'Chapecó · SC',
  site: 'yan.pro.br',
  pix: '',
  validadePadrao: 15,
  pagamentoPadrao: 'Mensalidade via PIX ou boleto, com vencimento no dia 10 de cada mês.',
  condicoesPadrao:
    'Despesas de deslocamento fora de Chapecó são cobradas à parte, mediante aprovação prévia.\n' +
    'Encontros cancelados com menos de 24 horas de antecedência são considerados realizados.\n' +
    'O contrato pode ser encerrado por qualquer das partes com 30 dias de aviso.\n' +
    'Todas as informações da empresa são tratadas com sigilo.',
  proximoNumero: 1,
  nomeAppKpi: 'App de indicadores',
  catalogo: CATALOGO_PADRAO,
  horasItemPadrao: 4,
  notaFormato:
    'As horas indicadas são as de encontro na sua empresa. Entre um encontro e outro há trabalho que você não vê: análise dos números, preparação de materiais e planilhas, e acompanhamento das tarefas combinadas. Esse tempo já está incluído no investimento.',
  valorHora: 0,
  valorMeioPeriodo: 0,
  valorDiaria: 0,
  faixasPorte: FAIXAS_PADRAO,
};
