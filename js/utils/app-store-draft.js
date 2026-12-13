import { popularApps } from '../config/site-catalog.js?v=6';
import { parseAppStoreUrl } from './app-store-url.js?v=2';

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
