const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const brl0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

export const fmtBRL = (v: number) => brl.format(v || 0);
export const fmtBRL0 = (v: number) => brl0.format(Math.round(v || 0));

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter((p) => p.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(p))
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || '·';

export const linhas = (s: string) =>
  s
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

export const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** Aceita 'kpi.empresa.com' e devolve 'https://kpi.empresa.com'. */
export const normalizarUrl = (s: string) => {
  const t = s.trim();
  if (!t) return '';
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
};

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export const fmtMoeda = (n: number) => (Number.isFinite(n) ? n : 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Lê um valor digitado no jeito brasileiro: "1.000,50", "1000,5", "1000" e também "1000.50". */
export function lerMoeda(s: string) {
  let t = s.replace(/[^\d,.]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (!/^\d+\.\d{1,2}$/.test(t)) t = t.replace(/\./g, ''); // "1.000" = mil; "1000.5" = decimal
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}
