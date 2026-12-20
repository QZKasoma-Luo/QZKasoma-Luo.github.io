// Who stands near the drawing on the poster "Nearest digits". A real run of the sums over all
// 4,096 pictures, so it lives in a file of its own and runs beside the page, in worker.ts.
import { random } from '../../scene/math';
import { COUNT, examples, study } from '../digits/near';
import { picture, write } from '../digits/strokes';

/** A four that could be a nine: the neighbours do not agree on it. */
export const DIGIT = 4;
/** Places on the poster. */
export const MANY = 900;
export const drawing = () => write(DIGIT, random(45), 0.9);

/** Which digit each of the nearest is, the nearest one first. */
export function crowd(): Uint8Array<ArrayBuffer> {
  const book = examples(), { sorted } = study(book, picture(drawing()));
  return Uint8Array.from({ length: MANY }, (_, i) => book.labels[sorted[i] & (COUNT - 1)]);
}
