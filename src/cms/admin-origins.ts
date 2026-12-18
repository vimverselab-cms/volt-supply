/**
 * Admin origins that may edit this site visually (the parent window of the editor iframe).
 * PUBLIC_CMS_ADMIN_ORIGINS decides, one rule each:
 *   not set or empty     the defaults below
 *   a comma-separated list   that list instead of the defaults
 *   none                 only localhost, no CMS admin
 */
export const DEFAULT_ADMIN_ORIGINS = ["https://8000.syedamirali.me","https://cms.vimverselab.com"];
export const LOCAL_ORIGINS = ['http://localhost:8000', 'http://127.0.0.1:8000'];

export function adminOrigins(value: string | undefined): string[] {
  const text = (value ?? '').trim();
  const configured = !text ? DEFAULT_ADMIN_ORIGINS : /^(none|off|false)$/i.test(text) ? [] : text.split(',');
  const origins = [...configured, ...LOCAL_ORIGINS].flatMap((entry) => {
    try {
      return entry.trim() ? [new URL(entry.trim()).origin] : [];
    } catch {
      return [];
    }
  });
  return [...new Set(origins)];
}
