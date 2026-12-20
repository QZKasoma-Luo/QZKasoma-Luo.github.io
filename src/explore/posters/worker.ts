import { crowd } from './crowd';

(self as unknown as { postMessage(data: unknown): void }).postMessage(crowd());
