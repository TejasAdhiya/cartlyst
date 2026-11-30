import type Vapi from '@vapi-ai/web';

// Vapi 2.x ships CommonJS. Dynamic imports can add another default wrapper
// depending on whether Vite optimized the dependency or bundled it for production.
export function vapiConstructor(module: unknown): typeof Vapi {
 let candidate = module;
 for (let depth = 0; depth < 4; depth++) {
  if (typeof candidate === 'function') return candidate as typeof Vapi;
  if (!candidate || typeof candidate !== 'object' || !('default' in candidate)) break;
  candidate = (candidate as {default: unknown}).default;
 }
 throw new Error('The voice SDK could not load. Refresh this page and try again.');
}
