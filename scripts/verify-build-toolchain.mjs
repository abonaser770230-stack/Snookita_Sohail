import fs from 'node:fs';
import assert from 'node:assert/strict';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const vite = pkg.dependencies?.vite || pkg.devDependencies?.vite || '';
const esbuild = pkg.devDependencies?.esbuild || pkg.dependencies?.esbuild || '';
const drizzleKit = pkg.devDependencies?.['drizzle-kit'] || pkg.dependencies?.['drizzle-kit'] || '';

assert.match(vite, /^\^?8\./, 'Vite 8 is expected by the current build configuration');
assert.match(esbuild, /^\^?0\.28\./, 'Root esbuild must satisfy Vite 8 peerOptional esbuild range');
assert.match(drizzleKit, /^\^?0\.31\./, 'Drizzle Kit version should remain explicit and reviewed');

console.log('PASS: Vite 8 and root esbuild peer requirements are aligned');
console.log('PASS: Drizzle Kit version is declared');
