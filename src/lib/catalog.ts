import type { Config, Frente, Frequencia, Modalidade } from './types';

// Frentes e entregáveis como estão em yan.pro.br/consultoria
export const CATALOGO_PADRAO: Config['catalogo'] = {
  estrategia: {
    nome: 'Estratégia',
    resumo: 'Decidir para onde ir e, principalmente, o que deixar de fazer.',
    itens: [
      'Diagnóstico da empresa e do mercado',
      'Planejamento estratégico anual em uma página',
      'Metas e prioridades por trimestre',
      'Expansão para novas regiões, produtos ou canais',
    ],
  },
  gestao: {
    nome: 'Gestão',
    resumo: 'Saber onde a empresa ganha e perde dinheiro, e quem é responsável pelo quê.',
    itens: [
      'DRE gerencial e fluxo de caixa que o dono entende',
      'Ponto de equilíbrio e margem por produto ou serviço',
      'Organograma, cargos e descrições de função',
      'Políticas internas: comercial, salarial e de produção',
    ],
  },
  comercial: {
    nome: 'Comercial',
    resumo: 'Vender mais com previsibilidade, e não só na base do esforço.',
    itens: [
      'Indicadores do funil e taxa de conversão',
      'Implantação e uso real de um CRM',
      'Política comercial, descontos e comissões',
      'Rotina de acompanhamento da equipe de vendas',
    ],
  },
  operacional: {
    nome: 'Operacional',
    resumo: 'Rotinas operacionais para o negócio funcionar sem grandes gargalos.',
    itens: [
      'Criação de rotinas da operação',
      'Indicadores voltados à produção ou prestação de serviço',
      'Atualização de procedimentos operacionais padrão (POPs) e onboarding',
      'Acompanhamento com os responsáveis de cada setor',
    ],
  },
  tecnologia: {
    nome: 'Tecnologia',
    resumo: 'Aplicativos sob medida para tirar o trabalho repetitivo das mãos da equipe.',
    itens: [
      'Mapeamento dos processos que podem ser automatizados',
      'Criação de aplicativos próprios e integração com ERP',
      'Inteligência artificial aplicada ao dia a dia da empresa',
      'Painéis de indicadores atualizados sem planilha manual',
    ],
  },
};

export const ETAPAS = [
  { nome: 'Diagnóstico', texto: 'Conversas com o dono e a equipe, e uma análise dos números para entender onde está o problema de verdade.' },
  { nome: 'Plano', texto: 'Prioridades claras, com responsáveis e prazos, num aplicativo exclusivo da sua empresa.' },
  { nome: 'Execução', texto: 'Presença na empresa, lado a lado com a equipe, para tirar o plano do papel.' },
  { nome: 'Acompanhamento', texto: 'Acompanhamento dos números para medir o avanço e ajustar a rota sempre que necessário.' },
];

export const NOME_FRENTE = (c: Config, f: Frente) => c.catalogo[f]?.nome ?? f;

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
  condicoesPadrao: [
    'Despesas de deslocamento fora de Chapecó são cobradas à parte, mediante aprovação prévia.',
    'Encontros cancelados com menos de 24 horas de antecedência são considerados realizados.',
    'O contrato pode ser encerrado por qualquer das partes com 30 dias de aviso.',
    'Todas as informações da empresa são tratadas com sigilo.',
  ].join('\n'),
  proximoNumero: 1,
  nomeAppKpi: 'App de indicadores',
  catalogo: CATALOGO_PADRAO,
};
