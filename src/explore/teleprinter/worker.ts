import { build } from './model';

const model = build(), { caps, ...rest } = model, bytes = [...Object.values(rest), ...caps].flatMap((s) => Object.values(s).map((a) => a.buffer as ArrayBuffer));
(self as unknown as { postMessage(data: unknown, transfer: Transferable[]): void }).postMessage(model, bytes);
