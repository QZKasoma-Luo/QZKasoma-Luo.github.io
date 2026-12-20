// The exhibits, in the order of the page. `rig` is light; the drafting runs in a worker.
import { card } from './card';
import { debarker } from './debarker';
import { index } from './index';
import { node } from './node';
import { phone } from './phone';
import type { Exhibit } from './rig';
import { rov } from './rov';

export const EXHIBITS: Record<string, Exhibit> = { rov, debarker, card, phone, node, index };
export const ORDER = Object.keys(EXHIBITS);
