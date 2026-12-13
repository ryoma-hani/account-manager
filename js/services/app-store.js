import { parseAppStoreUrl, safeAppStoreIconUrl } from '../utils/app-store-url.js?v=2';

async function fetchListings(path, params) {
  const url = new URL(path, 'https://itunes.apple.com');
  url.search = new URLSearchParams({ ...params, entity: 'software' });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
    });
    if (!response.ok) throw new Error('App Store request failed.');
    const { results } = await response.json();
    if (!Array.isArray(results)) throw new Error('Invalid App Store response.');
    return results;
  } finally {
    clearTimeout(timeout);
  }
}

function listingFromResult(result, country) {
  if (result?.kind !== 'software') return null;
  const listing = parseAppStoreUrl(`https://apps.apple.com/${country}/app/id${result.trackId}`);
  const name = typeof result.trackName === 'string' ? result.trackName.trim() : '';
  if (!listing || !name || name.length > 200) return null;
  return {
    appStoreId: listing.id,
    appStoreUrl: listing.url,
    name,
    developer: typeof result.artistName === 'string' ? result.artistName : '',
    genre: typeof result.primaryGenreName === 'string' ? result.primaryGenreName : '',
    iconUrl: safeAppStoreIconUrl(result.artworkUrl100) || safeAppStoreIconUrl(result.artworkUrl60),
  };
}

export async function searchAppStore(term) {
  const country = 'jp';
  const results = await fetchListings('/search', { term, country, limit: '12' });
  const listings = results.map((result) => listingFromResult(result, country)).filter(Boolean);
  return [...new Map(listings.map((listing) => [listing.appStoreId, listing])).values()];
}

export async function lookupAppStoreApp({ id, country }) {
  try {
    const results = await fetchListings('/lookup', { id, country });
    const result = results.find((item) => item?.kind === 'software' && String(item.trackId) === id);
    return listingFromResult(result, country);
  } catch {
    return null;
  }
}

export async function lookupAppStoreIcons(urls) {
  const idsByCountry = new Map();
  for (const url of urls) {
    const listing = parseAppStoreUrl(url);
    if (!listing) continue;
    if (!idsByCountry.has(listing.country)) idsByCountry.set(listing.country, new Set());
    idsByCountry.get(listing.country).add(listing.id);
  }

  const requests = [];
  for (const [country, ids] of idsByCountry) {
    const appIds = [...ids];
    for (let start = 0; start < appIds.length; start += 25) {
      const batch = appIds.slice(start, start + 25);
      requests.push(fetchListings('/lookup', { id: batch.join(','), country }).then((results) =>
        results.map((result) => listingFromResult(result, country))
          .filter((listing) => listing?.iconUrl && ids.has(listing.appStoreId)),
      ));
    }
  }

  const icons = new Map();
  for (const result of await Promise.allSettled(requests)) {
    if (result.status !== 'fulfilled') continue;
    for (const { appStoreUrl, iconUrl } of result.value) icons.set(appStoreUrl, iconUrl);
  }
  return icons;
}
