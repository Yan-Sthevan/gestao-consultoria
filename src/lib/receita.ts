// Dados públicos do CNPJ (Receita Federal) pela BrasilAPI: gratuita, sem chave, e responde direto ao navegador.
// https://brasilapi.com.br/docs#tag/CNPJ

export type DadosReceita = {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string;
  atividade: string;
  cidade: string;
  telefone: string;
  email: string;
  situacao: string;
  socio?: { nome: string; cargo: string };
};

export const soDigitosCnpj = (v: string) => v.replace(/\D/g, '');

export function formatarCnpj(v: string) {
  const d = soDigitosCnpj(v).slice(0, 14);
  if (d.length !== 14) return v;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

/** Confere os dois dígitos verificadores. */
export function cnpjValido(v: string) {
  const d = soDigitosCnpj(v);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const dv = (base: string) => {
    let soma = 0;
    let peso = base.length - 7;
    for (const n of base) {
      soma += Number(n) * peso--;
      if (peso < 2) peso = 9;
    }
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(d.slice(0, 12)) === Number(d[12]) && dv(d.slice(0, 13)) === Number(d[13]);
}

const PREPOSICOES = /^(da|de|do|das|dos|e)$/;

/** "CHAPECO" → "Chapeco"; preposições em minúsculas ("Sao Miguel do Oeste").
 *  Com `siglas`, palavras de até 3 letras ficam como vieram ("DGA", "EPP"): usado em nomes de empresa, não em cidades. */
function titulo(t: string, siglas = false) {
  return t
    .split(/\s+/)
    .filter(Boolean)
    .map((original, i) => {
      const p = original.toLowerCase();
      if (i > 0 && PREPOSICOES.test(p)) return p;
      if (siglas && original.length <= 3 && /^[A-Z0-9&]+$/.test(original)) return original;
      return p[0].toUpperCase() + p.slice(1);
    })
    .join(' ');
}

function telefone(t: string | null | undefined) {
  const d = (t ?? '').replace(/\D/g, '');
  if (d.length < 10) return '';
  const ddd = d.slice(0, 2), n = d.slice(2);
  return `(${ddd}) ${n.length === 9 ? `${n.slice(0, 5)}-${n.slice(5)}` : `${n.slice(0, 4)}-${n.slice(4)}`}`;
}

type RespostaBrasilApi = {
  cnpj: string;
  razao_social?: string;
  nome_fantasia?: string | null;
  cnae_fiscal_descricao?: string | null;
  municipio?: string | null;
  uf?: string | null;
  ddd_telefone_1?: string | null;
  email?: string | null;
  descricao_situacao_cadastral?: string | null;
  qsa?: { nome_socio?: string; qualificacao_socio?: string }[] | null;
};

export async function buscarCnpj(cnpj: string): Promise<DadosReceita> {
  const d = soDigitosCnpj(cnpj);
  if (!cnpjValido(d)) throw new Error('CNPJ inválido. Confira os 14 números.');
  let r: Response;
  try {
    r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${d}`);
  } catch {
    throw new Error('Não foi possível consultar a Receita agora. Verifique a internet e tente de novo.');
  }
  if (r.status === 404) throw new Error('CNPJ não encontrado na Receita.');
  if (r.status === 429) throw new Error('Muitas consultas seguidas. Espere um minuto e tente de novo.');
  if (!r.ok) throw new Error('A consulta à Receita não respondeu. Tente de novo em instantes.');
  const j = (await r.json()) as RespostaBrasilApi;
  const s = j.qsa?.find((x) => x.nome_socio);
  return {
    cnpj: formatarCnpj(d),
    razaoSocial: titulo(j.razao_social ?? '', true).replace(/\bEireli\b/g, 'EIRELI'),
    nomeFantasia: titulo(j.nome_fantasia ?? '', true),
    atividade: j.cnae_fiscal_descricao ? j.cnae_fiscal_descricao[0] + j.cnae_fiscal_descricao.slice(1).toLowerCase() : '',
    cidade: j.municipio ? `${titulo(j.municipio)} · ${j.uf ?? ''}`.trim() : '',
    telefone: telefone(j.ddd_telefone_1),
    email: (j.email ?? '').toLowerCase(),
    situacao: titulo(j.descricao_situacao_cadastral ?? ''),
    socio: s?.nome_socio ? { nome: titulo(s.nome_socio), cargo: (s.qualificacao_socio ?? '').replace(/^\d+-/, '').trim() } : undefined,
  };
}
