export const pad = (n: number) => String(n).padStart(2, '0');

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const hoje = () => toISO(new Date());

export const addDays = (s: string, n: number) => {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

export const addMonths = (s: string, n: number) => {
  const d = fromISO(s);
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimo));
  return toISO(d);
};

export const weekday = (s: string) => fromISO(s).getDay();

/** Segunda-feira da semana da data. */
export const startOfWeek = (s: string) => addDays(s, -((weekday(s) + 6) % 7));

export const diffDays = (a: string, b: string) =>
  Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);

export const mesKey = (s: string) => s.slice(0, 7);

export const diasNoMes = (ano: number, mes0: number) => new Date(ano, mes0 + 1, 0).getDate();

export const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const DIAS_LONGOS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** 14 dez */
export const fmtCurta = (s: string) => {
  if (!s) return '—';
  const d = fromISO(s);
  return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;
};

/** 14/12/2026 */
export const fmtData = (s: string) => {
  if (!s) return '—';
  const d = fromISO(s);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

/** 14 de dezembro de 2026 */
export const fmtExtenso = (s: string) => {
  if (!s) return '—';
  const d = fromISO(s);
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
};

/** dezembro de 2026 */
export const fmtMes = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return `${MESES[m - 1]} de ${y}`;
};

export const relativo = (s: string) => {
  const n = diffDays(hoje(), s);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  if (n > 1 && n < 7) return DIAS_LONGOS[weekday(s)];
  if (n < 0) return `há ${-n} dias`;
  return `em ${n} dias`;
};
