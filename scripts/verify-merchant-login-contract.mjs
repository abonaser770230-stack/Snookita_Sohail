import fs from 'node:fs';

const app = fs.readFileSync('src/App.tsx', 'utf8');
const routes = fs.readFileSync('src/server/routes.ts', 'utf8');
const legal = fs.readFileSync('src/pages/LegalPages.tsx', 'utf8');
const security = fs.readFileSync('src/server/securityService.ts', 'utf8');
const auth = fs.readFileSync('src/middleware/auth.ts', 'utf8');

const verifyHandlerStart = app.indexOf('const handleVerifyWhatsappOtp');
const verifyHandlerEnd = app.indexOf('const handleCreateOwnStore', verifyHandlerStart);
const verifyHandler = app.slice(verifyHandlerStart, verifyHandlerEnd);
const verifyRouteStart = routes.indexOf("app.post('/api/auth/verify-otp'");
const verifyRouteEnd = routes.indexOf("app.post('/api/auth/register-merchant'", verifyRouteStart);
const verifyRoute = routes.slice(verifyRouteStart, verifyRouteEnd);
const checks = [
  ['client normalizes Arabic and Persian OTP digits before submit', /replace\(\/\[٠-٩\]\/g/.test(verifyHandler) && /replace\(\/\[۰-۹\]\/g/.test(verifyHandler)],
  ['client requires exactly six normalized digits', /cleanedOtp\.length !== 6/.test(verifyHandler)],
  ['client submits normalized digits, not raw input', /code:\s*cleanedOtp/.test(verifyHandler)],
  ['login copy no longer claims there is no attempt lockout', !app.includes('بدون حظر') && app.includes('محاولات محدودة لحماية حسابك')],
  ['OTP request action is labelled as sending a verification code', app.includes('إرسال رمز التحقق')],
  ['server rate-limits OTP verification requests', /enforceIpRateLimit\(req, res, 'auth-verify'/.test(verifyRoute)],
  ['server requires a challenge and code', /challengeId\?: number/.test(verifyRoute) && /!b\.code\?\.trim\(\)/.test(verifyRoute)],
  ['server delegates verification to account-bound OTP service', /verifyMerchantWhatsAppOtp\(/.test(verifyRoute)],
  ['OTP service checks account ID, challenge ID, unused state and expiry', /eq\(twoFactorCodes\.id, Number\(params\.challengeId\)\)/.test(security) && /eq\(twoFactorCodes\.accountId, account\.id\)/.test(security) && /eq\(twoFactorCodes\.consumed, false\)/.test(security) && /gt\(twoFactorCodes\.expiresAt, now\)/.test(security)],
  ['OTP service caps attempts and uses constant-time hash comparison', /lt\(twoFactorCodes\.attempts, 5\)/.test(security) && /crypto\.timingSafeEqual/.test(security)],
  ['merchant auth checks current database account state', auth.includes('verifySessionToken(token)') && auth.includes('const accRes = await pool.query') && auth.includes("approvalStatus === 'suspended'") && auth.includes("roleStr !== 'owner'")],
  ['new store applications are held until phone challenge verification', /status: 'awaiting_phone_verification'/.test(security) && /eq\(storeApplications\.status, 'awaiting_phone_verification'\)/.test(security)],
  ['verified applications are promoted to pending inside OTP consumption transaction', /if \(rows\.length > 0 && account!\.role === 'owner'\)/.test(security) && /set\(\{ status: 'pending' \}\)/.test(security)],
  ['admin store application list exposes pending and provisioning-failed applications', routes.includes("inArray(storeApplications.status, ['pending', 'provisioning_failed'])")],
  ['merchant cannot submit a store application until account approval is approved', /app\.post\('\/api\/merchant\/create-store'[\s\S]*?account\.approvalStatus !== 'approved'[\s\S]*?locked\.approvalStatus !== 'approved'/.test(routes)],
  ['privacy copy does not falsely claim passwords are encrypted or that merchant login is email OTP already', !legal.includes('كلمات المرور مشفرة') && legal.includes('رموز تحقق مؤقتة للهاتف')],
  ['pattern password UI describes scrypt verification rather than reversible encryption', !fs.readFileSync('src/pages/SetPasswordPage.tsx', 'utf8').includes('يتم تشفير النمط') && security.includes('crypto.scryptSync')],
];

let failed = false;
for (const [label, passed] of checks) {
  console.log(`${passed ? 'PASS' : 'FAIL'}: ${label}`);
  if (!passed) failed = true;
}
if (failed) process.exitCode = 1;
