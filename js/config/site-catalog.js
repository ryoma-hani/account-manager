// サービス候補とおすすめのカテゴリ。ログインURL以外のドメインは domains に追加する。
export const popularSites = [
  { name: 'Adobe', url: 'https://auth.services.adobe.com/en_US/index.html', category: '仕事', domains: ['adobe.com'] },
  { name: 'Amazon', url: 'https://www.amazon.co.jp/ap/signin', category: '買い物', domains: ['amazon.com'] },
  { name: 'Apple', url: 'https://account.apple.com/', logo: 'apple', category: '生活', domains: ['apple.com'] },
  { name: 'Avast', url: 'https://id.avast.com/', logo: 'avast', category: '生活', domains: ['avast.com'] },
  { name: 'Discord', url: 'https://discord.com/login', logo: 'discord', category: 'SNS' },
  { name: 'Dropbox', url: 'https://www.dropbox.com/login', logo: 'dropbox', category: '仕事' },
  { name: 'Facebook', url: 'https://www.facebook.com/login/', logo: 'facebook', category: 'SNS' },
  { name: 'GitHub', url: 'https://github.com/login', logo: 'github', category: '開発' },
  { name: 'Google', url: 'https://accounts.google.com/', logo: 'google', category: '生活', domains: ['google.com', 'google.co.jp'] },
  { name: 'Instagram', url: 'https://www.instagram.com/accounts/login/', logo: 'instagram', category: 'SNS' },
  { name: 'LINE', url: 'https://access.line.me/', logo: 'line', category: 'SNS', domains: ['line.me'], appStoreId: '443904275' },
  { name: 'LinkedIn', url: 'https://www.linkedin.com/login', logo: 'linkedin', category: 'SNS' },
  { name: 'Microsoft', url: 'https://login.live.com/', logo: 'microsoft', category: '仕事', domains: ['live.com', 'microsoft.com', 'outlook.com'] },
  { name: 'Netflix', url: 'https://www.netflix.com/login', logo: 'netflix', category: '娯楽', appStoreId: '363590051' },
  { name: 'Notion', url: 'https://www.notion.so/login', logo: 'notion', category: '仕事', domains: ['notion.com'] },
  { name: 'PayPal', url: 'https://www.paypal.com/signin', logo: 'paypal', category: '金融・決済' },
  { name: 'Rakuten', url: 'https://grp01.id.rakuten.co.jp/rms/nid/login', logo: 'rakuten', category: '買い物', domains: ['rakuten.co.jp'] },
  { name: 'Slack', url: 'https://slack.com/signin', logo: 'slack', category: '仕事' },
  { name: 'Spotify', url: 'https://accounts.spotify.com/', logo: 'spotify', category: '娯楽', domains: ['spotify.com'] },
  { name: 'X', url: 'https://x.com/i/flow/login', logo: 'x', category: 'SNS', domains: ['twitter.com'] },
  { name: 'Yahoo! JAPAN', url: 'https://login.yahoo.co.jp/', category: '生活', domains: ['yahoo.co.jp'] },
];

const mobileAppPresets = [
  { name: 'はま寿司', category: '生活', aliases: ['はますし', 'ハマスシ'], appStoreId: '1523009390' },
  { name: 'モバイルSuica', category: '生活', aliases: ['Suica', 'スイカ', 'モバイルスイカ'], appStoreId: '1156875272' },
  { name: 'モバイルPASMO', category: '生活', aliases: ['PASMO', 'パスモ', 'モバイルパスモ'], appStoreId: '1489151487' },
];

const mobileSiteNames = new Set([
  'Amazon', 'Discord', 'Dropbox', 'Facebook', 'GitHub', 'Google', 'Instagram',
  'LINE', 'LinkedIn', 'Netflix', 'Notion', 'PayPal', 'Rakuten', 'Slack', 'Spotify', 'X',
]);
export const popularApps = [
  ...mobileAppPresets,
  ...popularSites.filter((site) => mobileSiteNames.has(site.name)),
];
const namedServices = [...popularSites, ...mobileAppPresets];

const recommendedPurposeTypes = {
  Adobe: ['仕事用'],
  Amazon: ['ネットショッピング', '個人用'],
  Apple: ['Apple'],
  Dropbox: ['ファイル共有'],
  GitHub: ['開発'],
  Google: ['Google'],
  LinkedIn: ['仕事用'],
  Netflix: ['動画配信', '個人用'],
  PayPal: ['決済'],
  Rakuten: ['ネットショッピング', '個人用'],
  Slack: ['仕事用'],
  Spotify: ['音楽配信', '個人用'],
  はま寿司: ['飲食', '外食', '個人用'],
  モバイルSuica: ['交通系IC', '交通', '個人用'],
  モバイルPASMO: ['交通系IC', '交通', '個人用'],
};

function normalizeName(name) {
  return (name ?? '').normalize('NFKC').trim().toLowerCase();
}

function hostname(url) {
  try {
    const parsed = new URL(url);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      !parsed.username &&
      !parsed.password
    )
      return parsed.hostname.replace(/^www\.|\.$/g, '');
  } catch {
    // 入力途中や空欄のURLは判定対象にしない。
  }
  return '';
}

export function findSiteByUrl(url) {
  const host = hostname(url);
  if (!host) return;
  return popularSites.find((site) =>
    [hostname(site.url), ...(site.domains ?? [])].some(
      (domain) => host === domain || host.endsWith('.' + domain),
    ),
  );
}

function findSiteByName(name) {
  const normalizedName = normalizeName(name);
  return namedServices.find((site) =>
    [site.name, ...(site.aliases ?? [])].some((label) => normalizeName(label) === normalizedName),
  );
}

export function suggestSiteCategory(name, url) {
  const byName = findSiteByName(name);
  const byDomain = findSiteByUrl(url);
  if (byName && byDomain && byName.category !== byDomain.category) return '';
  return (byName || byDomain)?.category ?? '';
}

export function suggestSitePurposeType(name, url, accounts, options) {
  const byName = findSiteByName(name);
  const byDomain = findSiteByUrl(url);
  if (byName && byDomain && byName !== byDomain) return '';

  const site = byName || byDomain;
  const normalizedName = normalizeName(name);
  const host = hostname(url);
  const savedTypes = new Set();
  for (const account of accounts) {
    if (!account.purpose_type?.trim()) continue;
    const accountByName = findSiteByName(account.service_name);
    const accountByDomain = findSiteByUrl(account.login_url);
    if (accountByName && accountByDomain && accountByName !== accountByDomain) continue;
    const accountSite = accountByName || accountByDomain;
    const accountHost = hostname(account.login_url);
    let isSameService = normalizedName && normalizedName === normalizeName(account.service_name);
    if (host && accountHost) isSameService = host === accountHost;
    if (site && accountSite) isSameService = site === accountSite;
    if (isSameService) savedTypes.add(normalizeName(account.purpose_type));
  }

  if (savedTypes.size > 1) return '';
  const candidates = savedTypes.size
    ? [...savedTypes]
    : recommendedPurposeTypes[site?.name] ?? [];
  for (const candidate of candidates) {
    const option = options.find((value) => normalizeName(value) === normalizeName(candidate));
    if (option) return option;
  }
  return '';
}
