import type { Sheet } from '../../scene/draft';
import { EXHIBITS } from './exhibits';

const parts = EXHIBITS[self.name].build();
const buffers = Object.values(parts).flatMap((s: Sheet) => [s.position.buffer, s.normal.buffer, s.color.buffer, s.linePosition.buffer, s.lineColor.buffer]);
(self as unknown as { postMessage(data: unknown, transfer: Transferable[]): void }).postMessage(parts, buffers as ArrayBuffer[]);
