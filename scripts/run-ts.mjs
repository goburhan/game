// TypeScript betiğini paketleyip Node ile çalıştırır.
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const out = resolve('node_modules/.tmp/' + process.argv[2].replace(/\W/g, '_') + '.mjs');
await build({ entryPoints: [process.argv[2]], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error' });
process.argv.splice(2, 1);
await import(pathToFileURL(out).href);
