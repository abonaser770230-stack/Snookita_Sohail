import { normalizeYemenPhone } from '../shared/whatsappConfig.ts';

function parseList(value: string | undefined): string[] {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function getConfiguredSuperAdminEmails(): string[] {
  return parseList(process.env['SUPER_ADMIN_EMAILS']).map((email) => email.toLowerCase());
}

export function getConfiguredSuperAdminPhones(): string[] {
  return parseList(process.env['SUPER_ADMIN_PHONES'])
    .map((phone) => normalizeYemenPhone(phone))
    .filter((phone): phone is string => Boolean(phone));
}

export function getPlatformWhatsappNumber(): string {
  return normalizeYemenPhone(process.env['PLATFORM_WHATSAPP_NUMBER'] || '') || getConfiguredSuperAdminPhones()[0] || '';
}

export function isConfiguredSuperAdminPhone(raw?: string | null): boolean {
  const normalized = normalizeYemenPhone(raw);
  return Boolean(normalized && getConfiguredSuperAdminPhones().includes(normalized));
}

export function isConfiguredSuperAdminIdentifier(raw?: string | null): boolean {
  const value = String(raw || '').trim();
  if (!value) return false;
  if (getConfiguredSuperAdminEmails().includes(value.toLowerCase())) return true;
  return isConfiguredSuperAdminPhone(value);
}
