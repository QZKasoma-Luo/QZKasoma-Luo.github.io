// The set, in the order it hangs. The newest hangs in front.
import type { Poster } from '../plates';
import { coast } from './coast';
import { find } from './find';
import { flood } from './flood';
import { liuxi } from './liuxi';
import { near } from './near';
import { pigy } from './pigy';
import { ring } from './ring';
import { span } from './span';
import { stop } from './stop';

export const POSTERS: Poster[] = [liuxi, span, near, flood, stop, coast, ring, find, pigy];
