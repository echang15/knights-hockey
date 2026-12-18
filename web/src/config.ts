export interface AppConfig {
  apiUrl: string;
  /** Present only in deployed environments. Absent => local dev, admin is open. */
  userPoolId?: string;
  clientId?: string;
}
export let config: AppConfig = { apiUrl: '/api' };
export async function loadConfig() {
  try { config = { ...config, ...(await (await fetch('/config.json', { cache: 'no-store' })).json()) }; } catch { /* defaults */ }
}
export const TEAM = { name: 'Knights', full: 'Delaware Knights Hockey', short: 'DEK' };
/** The team's social accounts (footer, header, gallery). */
export const SOCIAL = { instagram: { url: 'https://www.instagram.com/barstooldeknights', handle: '@barstooldeknights' } };
/** Month (1-12) a new season starts in. Games from this month on count toward the next season, e.g. Aug 2026 -> "2026-27". */
export const SEASON_START_MONTH = 8;
