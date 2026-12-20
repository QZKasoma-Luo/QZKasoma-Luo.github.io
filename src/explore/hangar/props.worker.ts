// Drafts the exhibits of the cabin this worker is named after.
import { buffers } from './hall/plan';
import type { Cabin } from './hall/plan';
import { PROPS } from './hall/props';

const parts = PROPS[self.name as Cabin]!.build();
(self as unknown as { postMessage(data: unknown, transfer: Transferable[]): void }).postMessage(parts, buffers(parts));
