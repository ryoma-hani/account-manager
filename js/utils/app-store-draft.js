import { popularApps } from '../config/site-catalog.js?v=6';
import { parseAppStoreUrl } from './app-store-url.js';

const prefix = '#app-store=';

export function readAppStoreDraft(hash) {
  if (!hash.startsWith(prefix)) return null;
  const input = hash.slice(prefix.length);
  if (!input || input.length > 2048) return { valid: false };

  let value;
  try {
    value = /^https%3a%2f%2f/i.test(input) ? decodeURIComponent(input) : input;
  } catch {
    return { valid: false };
  }

  const listing = parseAppStoreUrl(value);
  if (!listing) return { valid: false };
  return {
    valid: true,
    ...listing,
    site: popularApps.find((site) => site.appStoreId === listing.id),
  };
}

export async function lookupAppStoreName({ id, country }) {
  const url = new URL('https://itunes.apple.com/lookup');
  url.search = new URLSearchParams({ id, country, entity: 'software' });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
    });
    if (!response.ok) return '';
    const { results } = await response.json();
    if (!Array.isArray(results)) return '';
    const app = results.find((item) => item?.kind === 'software' && String(item.trackId) === id);
    const name = typeof app?.trackName === 'string' ? app.trackName.trim() : '';
    return name.length <= 200 ? name : '';
  } catch {
    return '';
  } finally {
    clearTimeout(timeout);
  }
}
