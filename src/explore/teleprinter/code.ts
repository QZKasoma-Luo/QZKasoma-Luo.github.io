// International Telegraph Alphabet No. 2: five holes or no holes for every sign, so there
// are 32 patterns. Two of them switch between letters and figures, and the others count twice.

/** Patterns that print nothing. */
export const CR = 8, LF = 2, SPACE = 4, FIGURES = 27, LETTERS = 31, BELL = 11;
const PAIRS: Record<number, [string, string]> = {
  1: ['E', '3'], 3: ['A', '-'], 5: ['S', "'"], 6: ['I', '8'], 7: ['U', '7'], 9: ['D', ''], 10: ['R', '4'], 11: ['J', ''], 12: ['N', ','], 13: ['F', ''], 14: ['C', ':'], 15: ['K', '('], 16: ['T', '5'],
  17: ['Z', '+'], 18: ['L', ')'], 19: ['W', '2'], 20: ['H', ''], 21: ['Y', '6'], 22: ['P', '0'], 23: ['Q', '1'], 24: ['O', '9'], 25: ['B', '?'], 26: ['G', ''], 28: ['M', '.'], 29: ['X', '/'], 30: ['V', '='],
};
/** What a pattern prints: 0–31 among the letters, 32–63 among the figures. */
export const SIGNS: string[] = Array.from({ length: 64 }, (_, i) => PAIRS[i & 31]?.[i >> 5] ?? '');
const FIND = new Map(SIGNS.flatMap((s, i) => (s ? [[s, i] as const] : [])));
FIND.set(' ', SPACE);

/** Marks the code does not have, and the nearest it does. */
const NEAR: Record<string, string> = {
  '!': '.', ';': ',', '&': '+', '"': "'", '‘': "'", '’': "'", '“': "'", '”': "'", '`': "'", '–': '-', '—': '-', '‑': '-', '…': '...', '[': '(', ']': ')', '{': '(', '}': ')', '_': '-', '·': '.', '×': 'X', '→': '-', '@': '(AT)', '%': '0/0', '#': 'NR ',
  '，': ', ', '、': ', ', '。': '. ', '：': ': ', '；': ', ', '？': '? ', '！': '. ', '（': ' (', '）': ') ', '「': "'", '」': "'", '『': "'", '』': "'", '《': "'", '》': "'", '　': ' ',
};
export const HAN = /\p{Script=Han}/u;
/** Kana and hangul are not in the code, nor in the book of numbers for Chinese characters. */
export const ABROAD = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** Capitals and the few marks there are. Chinese characters stay for `compose` to look up. */
export function plain(text: string) {
  const out = [...text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').replace(/\?!|!\?/g, '?')].map((c) => {
    const up = c.toUpperCase();
    if (FIND.has(up) || HAN.test(c)) return up;
    return NEAR[c] ?? (/\s/.test(c) ? ' ' : '?');
  }).join('');
  return out.replace(/ {2,}/g, ' ').replace(/ ([,.:?)])/g, '$1').trim();
}

/** One beat of the machine: a pattern, and what it leaves on the paper. */
export interface Beat {
  code: number;
  /** The carriage stands among the figures. */
  figure: boolean;
  sign?: string;
  /** The last figure of a number: this is the character it stands for. */
  means?: string;
  bell?: boolean;
}

/** Turns text into beats, and keeps in mind where the carriage stands. */
export class Typist {
  column = 0;
  figure = false;
  /** The line has numbers for characters in it, so the characters need a line below. */
  double = false;
  /** What stands right before the carriage. */
  private left: 'blank' | 'sign' | 'number' = 'blank';

  readonly width: number;

  constructor(width: number) {
    this.width = width;
  }

  private press(code: number, figure: boolean | null, out: Beat[], rest: Partial<Beat> = {}) {
    if (figure !== null && figure !== this.figure) {
      out.push({ code: figure ? FIGURES : LETTERS, figure: this.figure });
      this.figure = figure;
    }
    out.push({ code, figure: this.figure, ...rest });
  }
  turn(out: Beat[] = []) {
    this.press(CR, null, out);
    this.press(LF, null, out);
    if (this.double) this.press(LF, null, out);
    this.column = 0;
    this.double = false;
    this.left = 'blank';
    return out;
  }
  /** A single sign, without looking ahead. */
  sign(c: string, out: Beat[] = [], rest: Partial<Beat> = {}) {
    const i = FIND.get(c);
    if (i === undefined) return out;
    if (this.column >= this.width) {
      this.turn(out);
      if (c === ' ') return out;
    }
    if (c === ' ') this.press(SPACE, null, out);
    else this.press(i & 31, i > 31, out, { sign: c, ...rest });
    this.column += 1;
    this.left = c === ' ' ? 'blank' : 'sign';
    return out;
  }
  /** One sign from a keyboard. The number of a character keeps clear of its neighbours, as it does in `write`. */
  stroke(c: string, out: Beat[] = [], book?: (c: string) => string | undefined) {
    const han = HAN.test(c);
    if (han ? this.left !== 'blank' : this.left === 'number' && !/[ ,.:?)']/.test(c)) this.sign(' ', out);
    return han ? this.write(c, out, book) : this.sign(c, out);
  }
  /** Whole words, so that none is broken at the edge. `book` knows the number of a character. */
  write(text: string, out: Beat[] = [], book?: (c: string) => string | undefined) {
    const words = text.split(' ').flatMap((w) => w.match(/\p{Script=Han}[,.:?)']*|[^\p{Script=Han}]+/gu) ?? []);
    words.forEach((word, i) => {
      const [first] = word, number = HAN.test(first) ? book?.(first) ?? '????' : null, run = number ? number + [...word].slice(1).join('') : word;
      const gap = i && this.column ? 1 : 0;
      if (this.column && this.column + gap + run.length > this.width) this.turn(out);
      else if (gap) this.sign(' ', out);
      [...run].forEach((c, k) => this.sign(c, out, number && k === 3 ? { means: first } : {}));
      if (!number) return;
      this.double = true;
      if (run === number) this.left = 'number';
    });
    return out;
  }
  bell(out: Beat[] = []) {
    this.press(BELL, true, out, { bell: true });
    return out;
  }
}

/** The number of every character in the Chinese telegraph code, from one long line of characters in the order of their numbers. */
export function codebook(line: string) {
  const book = new Map<string, string>();
  [...line].forEach((c, i) => {
    if (c !== ' ') book.set(c, String(i).padStart(4, '0'));
  });
  return (c: string) => book.get(c);
}
