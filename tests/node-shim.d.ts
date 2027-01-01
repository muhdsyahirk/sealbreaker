// The few Node.js functions the tests use, declared by hand (instead of installing @types/node).
declare module 'node:fs' {
  export function readFileSync(path: string | URL, encoding: 'utf8'): string;
  export function readdirSync(path: string | URL): string[];
}
declare module 'node:vm' {
  export function runInNewContext(code: string, context: object, options?: { filename?: string }): unknown;
}
