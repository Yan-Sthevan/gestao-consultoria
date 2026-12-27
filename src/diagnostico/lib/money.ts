const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatMoney = (value: number) => BRL.format(value);

/** Lê um valor em reais: vazio = sem valor; `undefined` = inválido. Aceita 1500, 1.500 e 1.500,50. */
export function parseMoney(text: string): number | null | undefined {
  const clean = text.replace(/R\$|\s/g, '');
  if (!clean) return null;
  if (!/^(\d{1,9}|\d{1,3}(\.\d{3}){1,2})(,\d{1,2})?$/.test(clean)) return undefined;
  return Number(clean.replace(/\./g, '').replace(',', '.'));
}

/** Para preencher o campo na edição. */
export const moneyInput = (value: number | null) => (value === null ? '' : value.toFixed(2).replace('.', ',').replace(',00', ''));
