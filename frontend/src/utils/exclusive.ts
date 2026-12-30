// One at a time across the browser's tabs (exclusive.web.ts); the app has only itself.
export const exclusive = <T,>(_name: string, _waitMs: number, work: () => Promise<T>): Promise<T> => work();
