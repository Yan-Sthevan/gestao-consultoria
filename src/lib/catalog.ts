import type { Categoria, Config, Frequencia, Modalidade } from './types';

// Categorias e itens que aparecem ao montar orçamentos e o escopo das consultorias.
// Este é o padrão; cada conta edita o seu em Configurações.
const cat = (id: string, nome: string, resumo: string, itens: string[]): Categoria => ({ id, nome, resumo, itens });

export const CATALOGO_PADRAO: Categoria[] = [
  cat('estrategia', 'Estratégia', 'Para onde a empresa vai e o que deixar de fazer.', [
    'Diagnóstico da empresa',
    'Análise de mercado e concorrência',
    'Missão, visão e valores',
    'Análise SWOT',
    'Planejamento estratégico anual',
    'Metas e prioridades por trimestre',
    'Plano de ação com responsáveis e prazos',
    'Portfólio de produtos e serviços',
    'Expansão de mercados e canais',
    'Viabilidade de novos investimentos',
  ]),
  cat('financeiro', 'Financeiro', 'Saber onde a empresa ganha e perde dinheiro.', [
    'DRE gerencial',
    'Fluxo de caixa',
    'Orçamento anual',
    'Plano de contas gerencial',
    'Custos e ponto de equilíbrio',
    'Margem por produto ou serviço',
    'Formação de preço',
    'Capital de giro e endividamento',
    'Contas a pagar e a receber',
    'Painel de indicadores financeiros',
  ]),
  cat('pessoas', 'Pessoas', 'A pessoa certa no lugar certo, sabendo o que se espera dela.', [
    'Organograma',
    'Cargos e descrições de função',
    'Plano de cargos e salários',
    'Recrutamento e seleção',
    'Onboarding de colaboradores',
    'Avaliação de desempenho',
    'Remuneração variável',
    'Plano de treinamento',
    'Pesquisa de clima',
    'Desenvolvimento de líderes',
  ]),
  cat('comercial', 'Comercial', 'Vender mais com previsibilidade.', [
    'Política comercial',
    'Implantação de CRM',
    'Definição de margens',
    'Política de descontos',
    'Comissionamento',
    'Metas por vendedor',
    'Funil de vendas e conversão',
    'Processo de vendas',
    'Roteiro de atendimento',
    'Carteira de clientes (curva ABC)',
    'Pós-venda e recompra',
    'Rotina com a equipe de vendas',
  ]),
  cat('marketing', 'Marketing', 'Ser lembrado e gerar contatos de forma constante.', [
    'Posicionamento e público-alvo',
    'Identidade visual e da marca',
    'Site e presença digital',
    'Redes sociais',
    'Geração de leads',
    'Calendário de campanhas',
    'Materiais de venda (catálogo, apresentação)',
    'Indicadores de marketing',
  ]),
  cat('operacoes', 'Operações', 'A rotina funcionando sem depender do dono.', [
    'Mapeamento de processos',
    'Procedimentos operacionais (POPs)',
    'Rotinas por setor',
    'Indicadores de produção ou serviço',
    'Planejamento e controle da produção (PCP)',
    'Qualidade e retrabalho',
    'Redução de desperdícios',
    'Layout e fluxo produtivo',
    'Programa 5S',
    'Reunião diária com líderes',
  ]),
  cat('compras', 'Compras e estoque', 'Comprar bem e ter o que precisa, sem dinheiro parado.', [
    'Política de compras',
    'Cadastro e avaliação de fornecedores',
    'Cotação e negociação',
    'Gestão de estoque',
    'Estoque mínimo e ponto de pedido',
    'Inventário e acuracidade',
    'Curva ABC de materiais',
  ]),
  cat('tecnologia', 'Tecnologia', 'Menos trabalho repetitivo e informação na hora.', [
    'Mapeamento de automações',
    'Escolha ou troca de ERP',
    'Integração com ERP',
    'Aplicativo sob medida',
    'Painel de indicadores (BI)',
    'Relatórios automáticos',
    'Checklists e formulários digitais',
    'Inteligência artificial no dia a dia',
    'Segurança e backup de dados',
  ]),
  cat('governanca', 'Governança', 'Decisões claras entre sócios e uma empresa preparada para o futuro.', [
    'Acordo de sócios',
    'Conselho consultivo',
    'Reunião mensal de resultados',
    'Planejamento de sucessão',
    'Separação entre pessoa física e empresa',
    'Calendário de obrigações e prazos',
  ]),
];

/** Categoria pelo id. Se ela foi apagada do catálogo, os itens antigos continuam aparecendo, em "Outros". */
export const categoria = (c: Config, id: string): Categoria =>
  c.catalogo.find((x) => x.id === id) ?? { id, nome: 'Outros', resumo: '', itens: [] };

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
  semanal: 'Semanal',
  quinzenal: 'Quinzenal',
  mensal: 'Mensal',
};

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
};
