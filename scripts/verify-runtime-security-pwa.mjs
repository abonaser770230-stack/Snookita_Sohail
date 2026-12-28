import fs from 'node:fs';
import assert from 'node:assert/strict';

const crypto = fs.readFileSync('src/server/crypto.ts', 'utf8');
const auth = fs.readFileSync('src/server/securityService.ts', 'utf8');
const health = fs.readFileSync('src/server/healthService.ts', 'utf8');
const healthPage = fs.readFileSync('src/pages/AdminHealthPage.tsx', 'utf8');
const vite = fs.readFileSync('vite.config.ts', 'utf8');
const main = fs.readFileSync('src/main.tsx', 'utf8');
const env = fs.readFileSync('.env.example', 'utf8');
const server = fs.readFileSync('server.ts', 'utf8');
const database = fs.readFileSync('src/db/index.ts', 'utf8');
const checks = [
  ['token encryption refuses to generate process-local fallback keys', crypto.includes('TOKEN_ENCRYPTION_KEY must be configured') && !crypto.includes("process.env['TOKEN_ENCRYPTION_KEY'] = raw")],
  ['session signing refuses to generate process-local fallback secrets', auth.includes('SESSION_SECRET must be configured') && !auth.includes("process.env['SESSION_SECRET'] = secret")],
  ['health service checks both required stable secrets', health.includes('stable_security_secrets') && health.includes("process.env['SESSION_SECRET']") && health.includes("process.env['TOKEN_ENCRYPTION_KEY']")],
  ['health service and dashboard agree on 33 checks', health.includes('checks.length === 33') && healthPage.includes('[${c.index}/33]') && healthPage.includes('33 فحصاً')],
  ['active integration credentials are checked only through the integration readiness check', health.includes('active_integration_credentials') && health.includes("process.env['META_APP_SECRET']") && health.includes("process.env['ULTRAMSG_TOKEN']") && health.includes("process.env['ULTRAMSG_INSTANCE_ID']") && health.includes("process.env['TELEGRAM_BOT_TOKEN']")],
  ['platform administrator identity readiness is reported without exposing values', health.includes('platform_admin_identity') && health.includes("process.env['SUPER_ADMIN_EMAILS']") && health.includes("process.env['SUPER_ADMIN_PHONES']") && health.includes('هوية مدير المنصة غير مكتمل')],
  ['PWA uses a dedicated generated worker filename', vite.includes("filename: 'snookita-sw.js'")],
  ['PWA excludes API routes from navigation fallback', vite.includes('navigateFallbackDenylist: [/^\\/api\\//]')],
  ['PWA does not cache live store API responses', !vite.includes('snookita-store-api-cache') && !vite.includes('/^\\/api\\/store\\/') ],
  ['legacy /sw.js service-worker registrations are retired', main.includes("endsWith('/sw.js')") && main.includes('registration.unregister()')],
  ['required secrets are documented in the environment template', env.includes('TOKEN_ENCRYPTION_KEY=') && env.includes('SESSION_SECRET=')],
  ['dotenv is loaded before database-dependent modules are evaluated', server.trimStart().startsWith("import 'dotenv/config';") && !server.includes('dotenv.config()')],
  ['production refuses to start with the silent in-memory database stub', database.includes("process.env['NODE_ENV'] === 'production'") && database.includes('Database configuration is required in production')],
  ['DATABASE_URL and SUPABASE_DB_URL are passed to pg as connection strings', database.includes("process.env['DATABASE_URL'] || process.env['SUPABASE_DB_URL']") && database.includes('connectionString: directDatabaseUrl')],
  ['development keeps the explicit no-database mock fallback', database.includes('global._postgresPool = createMockPool()')],
];
for (const [name, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  assert.ok(ok, name);
}
console.log(`Runtime security and PWA checks: ${checks.length}/${checks.length} passed`);
