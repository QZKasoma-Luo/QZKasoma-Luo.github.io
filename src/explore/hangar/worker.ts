import { buffers } from './hall/plan';
import { build } from './model';

const model = build();
(self as unknown as { postMessage(data: unknown, transfer: Transferable[]): void }).postMessage(model, buffers(model));
