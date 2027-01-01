/*
 * Lets the tests load files of the app that Next would bundle: "@/lib/x", the
 * color library (its files name each other without an extension) and
 * "server-only". `stand` puts small stand-ins where a database would be.
 * Import what needs it with `await import()`, after this.
 */
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const stands: Record<string, string> = { 'server-only': '' };

/** The source of a module to use instead of `name`. */
export const stand = (name: string, code: string) => (stands[name] = code);

registerHooks({
  resolve(name, context, next) {
    if (name in stands) return { url: `data:text/javascript,${encodeURIComponent(stands[name])}`, shortCircuit: true };
    if (name.startsWith('@/')) {
      const at = new URL(`../src/${name.slice(2)}`, import.meta.url).href;
      const file = ['.ts', '.tsx', '/index.ts'].map((x) => at + x).find((x) => existsSync(fileURLToPath(x)));
      return next(file ?? at, context);
    }
    try {
      return next(name, context);
    } catch (e) {
      const inside = !name.startsWith('.') && context.parentURL?.includes('/src/');
      if (!inside && /\.(ts|js|json)$/.test(name)) throw e;
      try {
        return next(`${name}.js`, context);
      } catch {
        return next(`${name}.ts`, context);
      }
    }
  },
});
