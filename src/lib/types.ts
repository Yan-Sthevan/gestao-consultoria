export type Frente = 'estrategia' | 'gestao' | 'comercial' | 'operacional' | 'tecnologia';
export const FRENTES: Frente[] = ['estrategia', 'gestao', 'comercial', 'operacional', 'tecnologia'];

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

export type Frequencia = 'semanal' | 'quinzenal' | 'mensal';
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
  fim: string; // '' = sem data de término
  frequencia: Frequencia;
  diaSemana: number; // 0 = domingo
  semanaDoMes: number; // 1..4, 5 = última (só mensal)
  horario: string; // HH:MM
  duracaoH: number;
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
  notas: string;
  proximosPassos: string;
}

export interface Pagamento {
  id: string;
  consultoriaId: string;
  competencia: string; // YYYY-MM
  valor: number;
  pagoEm: string; // '' = em aberto
}

export type StatusOrcamento = 'rascunho' | 'enviado' | 'aprovado' | 'recusado';

export interface OrcFrente {
  frente: Frente;
  itens: string[];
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
  frequencia: Frequencia;
  encontrosHoras: number;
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

export interface FrenteCatalogo {
  nome: string;
  resumo: string;
  itens: string[];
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
  catalogo: Record<Frente, FrenteCatalogo>;
}

export interface DB {
  versao: 1;
  exemplo: boolean;
  clientes: Cliente[];
  consultorias: Consultoria[];
  encontros: Encontro[];
  pagamentos: Pagamento[];
  orcamentos: Orcamento[];
  config: Config;
}
