// Junta supabase/src e public/shared.js no arquivo único que vai para o Supabase.
import { build } from 'esbuild';
export const bundle = async () => (await build({
  entryPoints: [new URL('src/api.js', import.meta.url).pathname], bundle: true, write: false, format: 'esm', target: 'es2022', charset: 'utf8', external: ['npm:*', 'node:*'], legalComments: 'none',
  banner: { js: '// @ts-nocheck\n// ARQUIVO GERADO. Edite supabase/src/api.js e rode "npm run build".' },
})).outputFiles[0].text;
if (process.argv[1] === new URL(import.meta.url).pathname) { const { mkdir, writeFile } = await import('node:fs/promises'); const d = new URL('functions/api/', import.meta.url); await mkdir(d, { recursive: true }); await writeFile(new URL('index.ts', d), await bundle()); }
