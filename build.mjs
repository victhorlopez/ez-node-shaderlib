// Builds dist/ from src/, with Vite. They are modules, and the one of litegraph imports the one of the core:
//
//   ez-node-shaderlib.core.js        src/core/index.js
//   ez-node-shaderlib.litegraph.js   src/litegraph/index.js
//
// dist/ is not in git. Inside ez-shader-editor nothing has to be installed, its build runs this one with its own Vite.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const dir = path.dirname(fileURLToPath(import.meta.url));
const core = path.join(dir, 'src/core/index.js');
const banner = '// Generated from src/ of ez-node-shaderlib by its build.mjs. Do not edit.';

async function buildBundle(entry, file, external) {
    await build({
        root: dir,
        configFile: false,
        logLevel: 'warn',
        build: {
            outDir: 'dist',
            emptyOutDir: false,
            minify: false,
            lib: { entry, formats: ['es'], fileName: () => file },
            rollupOptions: { ...external, output: { banner, ...external?.output } },
        },
    });
    console.log(`built   dist/${file}`);
}

await buildBundle('src/core/index.js', 'ez-node-shaderlib.core.js');
// there is only one core, with the same targets for everybody
await buildBundle('src/litegraph/index.js', 'ez-node-shaderlib.litegraph.js', {
    external: (id, importer) => !!importer && id.startsWith('.') && path.resolve(path.dirname(importer), id) === core || id === core,
    output: { paths: (id) => (path.resolve(id) === core ? './ez-node-shaderlib.core.js' : id) },
});
