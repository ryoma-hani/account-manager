export function parseAppStoreUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname !== 'apps.apple.com' ||
      url.port || url.username || url.password) return null;

  const match = url.pathname.match(/^\/(?:(?<country>[a-z]{2})\/)?app\/(?:[^/]+\/)?id(?<id>[1-9]\d{0,17})\/?$/);
  if (!match) return null;
  const { country = 'jp', id } = match.groups;
  return { country, id, url: `https://apps.apple.com/${country}/app/id${id}` };
}

export function safeAppStoreIconUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /^is[0-9]+-ssl\.mzstatic\.com$/.test(url.hostname) &&
      !url.port && !url.username && !url.password && !url.search && !url.hash &&
      url.pathname.startsWith('/image/thumb/') ? url.href : '';
  } catch {
    return '';
  }
}
