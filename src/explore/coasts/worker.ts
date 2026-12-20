import type { Coast } from './places';
import { buffers, read } from './relief';

const port = self as unknown as { name: string; postMessage(data: unknown, transfer: Transferable[]): void };
void read(port.name as Coast).then((r) => port.postMessage(r, buffers(r)), () => port.postMessage(null, []));
