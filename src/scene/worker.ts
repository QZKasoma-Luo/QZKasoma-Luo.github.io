import { buffers, build } from './build';

const model = build();
(self as unknown as { postMessage(data: unknown, transfer: Transferable[]): void }).postMessage(model, buffers(model) as ArrayBuffer[]);
