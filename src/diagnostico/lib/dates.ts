/** Data local de hoje em AAAA-MM-DD, sem passar por UTC. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** AAAA-MM-DD → DD/MM/AAAA. */
export const formatDate = (iso: string) => iso.split('-').reverse().join('/');

/** Data e hora do registro, no fuso do aparelho. */
export const formatDateTime = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
