/** Id de uma categoria do catálogo (ex.: 'financeiro'). As categorias são editáveis em Configurações. */
export type Frente = string;

export interface Contato {
  id: string;
  nome: string;
  cargo: string;
  email: string;
  telefone: string;
}

export type StatusCliente = 'ativo' | 'prospect' | 'inativo';

export interface Cliente {
  id: string;
  nome: string;
  razaoSocial: string;
  cnpj: string;
  segmento: string;
  cidade: string;
  funcionarios: string;
  status: StatusCliente;
  contatos: Contato[];
  observacoes: string;
  criadoEm: string;
}

/** 'duas' = dois encontros por semana (diaSemana e diaSemana2) */
export type Frequencia = 'duas' | 'semanal' | 'quinzenal' | 'mensal';
export type Modalidade = 'presencial' | 'online' | 'hibrido';
export type StatusConsultoria = 'planejada' | 'andamento' | 'pausada' | 'concluida';

export interface ItemEscopo {
  id: string;
  frente: Frente;
  texto: string;
  feito: boolean;
}

export interface Consultoria {
  id: string;
  clienteId: string;
  titulo: string;
  status: StatusConsultoria;
  inicio: string; // YYYY-MM-DD
  fim: string; // data do último encontro previsto (calculada pelo início, frequência e meses)
  /** Duração do contrato em meses (vem do orçamento). Define o nº de encontros e de mensalidades. */
  meses: number;
  frequencia: Frequencia;
  diaSemana: number; // 0 = domingo
  diaSemana2: number; // segundo dia, só na frequência 'duas'
  semanaDoMes: number; // 1..4, 5 = última (só mensal)
  horario: string; // HH:MM
  duracaoH: number;
  /** Horas do encontro no 2º dia (só na frequência 'duas'); ex.: 6h na terça + 3h na quinta */
  duracaoH2: number;
  modalidade: Modalidade;
  escopo: ItemEscopo[];
  valorMensal: number;
  diaVencimento: number;
  orcamentoId: string;
  notas: string;
  cor: number;
  linkKpi: string; // endereço do app de indicadores liberado para a empresa
}

export type StatusEncontro = 'previsto' | 'realizado' | 'cancelado';

/** Encontro registrado. Se `origem` existe, ele substitui a ocorrência gerada pela frequência naquela data. */
export interface Encontro {
  id: string;
  consultoriaId: string;
  origem: string; // data da ocorrência programada; '' = encontro extra
  data: string;
  horario: string;
  status: StatusEncontro;
  pauta: string;
  notas: string; // resumo do dia: obrigatório para marcar como realizado
  /** Motivo do cancelamento: obrigatório para cancelar */
  motivo?: string;
  proximosPassos: string;
}

export interface Pagamento {
  id: string;
  consultoriaId: string;
  competencia: string; // YYYY-MM
  valor: number;
  pagoEm: string; // '' = em aberto
  /** Anotação da baixa (ex.: "PIX", "pagou com desconto") */
  obs?: string;
}

export type StatusOrcamento = 'rascunho' | 'enviado' | 'aprovado' | 'recusado';

export interface OrcFrente {
  frente: Frente;
  itens: string[];
  /** Horas dos itens digitados só para este cliente (os do catálogo usam as horas do catálogo) */
  horas?: Record<string, number>;
}

export interface Orcamento {
  id: string;
  numero: string;
  clienteId: string;
  contatoNome: string;
  titulo: string;
  data: string;
  validadeDias: number;
  contexto: string;
  objetivos: string; // um por linha
  frentes: OrcFrente[];
  mostrarEtapas: boolean;
  /** Mostra a nota sobre o trabalho fora dos encontros (texto em Config.notaFormato) */
  mostrarNotaFormato: boolean;
  frequencia: Frequencia;
  encontrosHoras: number;
  /** Horas do 2º encontro da semana (só na frequência 'duas') */
  encontrosHoras2: number;
  /** Faixa de porte usada no cálculo de horas: índice em Config.faixasPorte, -1 = pelo nº de funcionários do cliente */
  porte: number;
  modalidade: Modalidade;
  duracaoMeses: number;
  tipoInvestimento: 'mensal' | 'fechado';
  valor: number;
  desconto: number; // %
  pagamento: string;
  condicoes: string; // uma por linha
  status: StatusOrcamento;
  consultoriaId: string;
  atualizadoEm: string;
}

export interface Categoria {
  id: string;
  nome: string;
  resumo: string;
  itens: string[];
  /** Horas estimadas por item (chave = texto do item). Não aparecem para o cliente. */
  horas: Record<string, number>;
}

/** Faixa de porte por número de funcionários; `ate` null = sem limite. O fator multiplica as horas do escopo. */
export interface FaixaPorte {
  ate: number | null;
  fator: number;
}

export interface Config {
  nome: string;
  assinatura: string;
  cnpj: string;
  email: string;
  whatsapp: string;
  cidade: string;
  site: string;
  pix: string;
  validadePadrao: number;
  pagamentoPadrao: string;
  condicoesPadrao: string;
  proximoNumero: number;
  nomeAppKpi: string;
  /** Categorias de serviço, na ordem em que aparecem */
  catalogo: Categoria[];
  /** Horas de um item digitado só para um cliente, até você ajustar */
  horasItemPadrao: number;
  /** Nota impressa abaixo do Formato: as horas são de encontro, e há trabalho por trás delas */
  notaFormato: string;
  /** Preço de referência da hora, para sugerir o valor do orçamento (só para você) */
  valorHora: number;
  /** Preço do meio período (3h) e da diária (6h); 0 = horas × valor da hora */
  valorMeioPeriodo: number;
  valorDiaria: number;
  faixasPorte: FaixaPorte[];
}

/** Caderno de anotações (página /caderno). */
export interface Caderno {
  id: string;
  nome: string;
  ordem: number;
  criadoEm: string; // ISO
}

/** Folha de um caderno. O texto é HTML simples (parágrafos, títulos, negrito, itálico, listas). */
export interface Folha {
  id: string;
  cadernoId: string;
  titulo: string;
  html: string;
  ordem: number;
  criadoEm: string; // ISO
  atualizadoEm: string; // ISO
}

export interface DB {
  versao: 1;
  exemplo: boolean;
  clientes: Cliente[];
  consultorias: Consultoria[];
  encontros: Encontro[];
  pagamentos: Pagamento[];
  orcamentos: Orcamento[];
  cadernos: Caderno[];
  folhas: Folha[];
  config: Config;
}
