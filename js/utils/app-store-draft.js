import { popularApps } from '../config/site-catalog.js?v=6';

const prefix = '#app-store=';

export function readAppStoreDraft(hash) {
  if (!hash.startsWith(prefix)) return null;
  const input = hash.slice(prefix.length);
  if (!input || input.length > 2048) return { valid: false };

  let url;
  try {
    url = new URL(/^https%3a%2f%2f/i.test(input) ? decodeURIComponent(input) : input);
  } catch {
    return { valid: false };
  }

  if (url.protocol !== 'https:' || url.hostname !== 'apps.apple.com' ||
      url.port || url.username || url.password) return { valid: false };

  const match = url.pathname.match(/^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id([1-9]\d{0,17})\/?$/);
  if (!match) return { valid: false };

  return {
    valid: true,
    site: popularApps.find((site) => site.appStoreId === match[1]),
  };
}
