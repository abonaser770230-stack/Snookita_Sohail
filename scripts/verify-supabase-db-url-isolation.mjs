import fs from 'node:fs';
import assert from 'node:assert/strict';

const source = fs.readFileSync('src/server/supabaseClient.ts', 'utf8');
const helperMatch = source.match(/function getSupabaseDirectDbUrl\\(\\): string \\{[\\s\\S]*?\\n\\}/);
assert.ok(helperMatch, 'Supabase direct database URL helper must exist');
const helper = helperMatch[0];

// Check executable environment access, not explanatory comments.
assert.match(
  helper,
  /process\\.env\\[['"]SUPABASE_DB_URL['"]\\]/,
  'dedicated Supabase DB URL must be supported',
);
assert.doesNotMatch(
  helper,
  /process\\.env\\[['"]DATABASE_URL['"]\\]/,
  'primary PostgreSQL DATABASE_URL must never be read as the Supabase schema target',
);

const bootstrapStart = source.indexOf('export async function ensureSupabaseSchemaOnStartup');
assert.ok(bootstrapStart >= 0, 'Supabase schema bootstrap must exist');
const bootstrap = source.slice(bootstrapStart);
assert.match(bootstrap, /AUTO_APPLY_SUPABASE_SCHEMA/);
assert.match(bootstrap, /getSupabaseDirectDbUrl\\(\\)/, 'bootstrap must use the dedicated URL resolver');
console.log('PASS: Supabase schema auto-apply requires an explicitly configured SUPABASE_DB_URL');
console.log('PASS: primary DATABASE_URL cannot be selected as the Supabase schema target');
