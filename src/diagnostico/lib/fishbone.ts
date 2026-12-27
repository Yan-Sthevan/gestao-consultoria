import { CATEGORY_IDS, causesOf, type Cause, type CauseCategory } from './causes';

/* Medidas do diagrama de Ishikawa, em unidades do SVG. O SVG não quebra linhas sozinho, então a quebra é feita aqui. */

export const WIDTH = 1000;
const HEAD = { x: 812, width: 178 };
const FIRST_JOINT = 280;
const PITCH = 250;
/** Quanto a espinha se inclina para a esquerda até a categoria. */
const LEAN = 85;
const LINE = 18;
const GAP = 16;
const MARGIN = 26;
const MIN_HALF = 150;
const LABEL = 32;
/** Letras por linha que cabem entre duas espinhas. */
const CAUSE_CHARS = 23;
const HEAD_CHARS = 15;
const HEAD_LINES = 5;

/** Quebra em linhas de até `max` letras. Uma palavra maior que a linha é cortada. */
export function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    let rest = word;
    if (line && line.length + 1 + rest.length <= max) {
      line += ` ${rest}`;
      continue;
    }
    if (line) lines.push(line);
    for (; rest.length > max; rest = rest.slice(max)) lines.push(rest.slice(0, max));
    line = rest;
  }
  return line ? [...lines, line] : lines;
}

export interface Bone {
  category: CauseCategory;
  /** Ponta da espinha, onde fica a categoria. */
  tip: { x: number; y: number };
  joint: number;
  labelY: number;
  causes: { id: string; lines: string[]; x: number; textY: number; lineX: number; lineY: number }[];
}

const wrapped = (causes: Cause[], category: CauseCategory) => causesOf(causes, category).map((c) => ({ id: c.id, lines: wrap(c.texto, CAUSE_CHARS) }));
const blockHeight = (lines: string[]) => lines.length * LINE + GAP;

export function fishbone(title: string, causes: Cause[]) {
  const half = (ids: CauseCategory[]) =>
    Math.max(MIN_HALF, ...ids.map((id) => wrapped(causes, id).reduce((sum, c) => sum + blockHeight(c.lines), MARGIN * 1.5)));
  const top = half(CATEGORY_IDS.slice(0, 3));
  const bottom = half(CATEGORY_IDS.slice(3));
  const all = wrap(title, HEAD_CHARS);
  const headLines = all.length > HEAD_LINES ? [...all.slice(0, HEAD_LINES - 1), `${all[HEAD_LINES - 1].slice(0, HEAD_CHARS - 1)}…`] : all;
  const spine = LABEL + top;

  const bones = CATEGORY_IDS.map((category, i): Bone => {
    const up = i < 3;
    const size = up ? top : bottom;
    const joint = FIRST_JOINT + (i % 3) * PITCH;
    const tipY = up ? spine - size : spine + size;
    const boneX = (y: number) => joint - (LEAN * Math.abs(y - spine)) / size;
    let y = up ? tipY + 6 : spine + MARGIN / 2;
    return {
      category,
      tip: { x: joint - LEAN, y: tipY },
      joint,
      labelY: up ? 0 : tipY,
      causes: wrapped(causes, category).map(({ id, lines }) => {
        const start = y;
        y += blockHeight(lines);
        const lineY = y - 4;
        // O texto acaba antes do ponto mais à esquerda da espinha neste trecho.
        return { id, lines, x: Math.min(boneX(start), boneX(lineY)) - 10, textY: start + LINE, lineX: boneX(lineY), lineY };
      }),
    };
  });
  const headHeight = Math.max(92, headLines.length * 25 + 34);
  return { height: spine + bottom + LABEL, spine, bones, head: { ...HEAD, y: spine - headHeight / 2, height: headHeight, lines: headLines } };
}
