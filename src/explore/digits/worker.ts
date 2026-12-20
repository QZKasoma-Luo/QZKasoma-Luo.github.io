import { build } from './model';

const model = build(), sheets = [model.plate, ...model.digits, model.examples].flatMap((s) => Object.values(s).map((a) => a.buffer as ArrayBuffer));
(self as unknown as { postMessage(data: unknown, transfer: Transferable[]): void }).postMessage(model, sheets);
