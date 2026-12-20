/** A worker that posts one message back, or the same work here if workers are not allowed. */
export function inWorker<T>(make: () => Worker, here: () => T | Promise<T>): Promise<T> {
  return new Promise((resolve) => {
    const fallback = () => resolve(here());
    try {
      const worker = make();
      worker.onmessage = (event: MessageEvent<T>) => {
        resolve(event.data);
        worker.terminate();
      };
      worker.onerror = () => {
        worker.terminate();
        fallback();
      };
    } catch {
      fallback();
    }
  });
}
