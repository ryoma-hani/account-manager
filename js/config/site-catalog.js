import { parseAppStoreUrl } from '../utils/app-store-url.js?v=2';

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

const purposeByCategory = {
  仕事: ['仕事用'],
  '金融・決済': ['金融・決済', '決済'],
  買い物: ['買い物', 'ネットショッピング'],
  SNS: ['SNS'],
  開発: ['開発', '仕事用'],
  娯楽: ['娯楽'],
};

const categoryByAppStoreGenre = {
  business: ['仕事', '仕事用'],
  travel: ['生活', '旅行', '交通'],
  navigation: ['生活', '交通'],
  productivity: ['仕事', '仕事用'],
  music: ['娯楽', '音楽配信'],
  games: ['娯楽', 'ゲーム'],
  lifestyle: ['生活'],
  entertainment: ['娯楽'],
  finance: ['金融・決済', '金融・決済', '決済'],
  education: ['生活', '教育'],
  reference: ['生活', '学習'],
  'food & drink': ['生活', '飲食', '外食'],
  shopping: ['買い物', 'ネットショッピング', '買い物'],
  'social networking': ['SNS', 'SNS'],
};

const nameRules = [
  [/銀行|信用金庫|信用組合|ネットバンク|\bbank(?:ing)?\b/i, ['金融・決済', '銀行', 'ネットバンキング']],
  [/証券|投資信託|株取引|\bbrokerage\b/i, ['金融・決済', '証券', '投資']],
  [/クレジットカード|カード会員|\bcredit card\b/i, ['金融・決済', 'クレジットカード', '決済']],
  [/電子マネー|キャッシュレス|決済/i, ['金融・決済', '決済']],
  [/ホームセンター|ネットショッピング|オンライン(?:ショップ|ストア)|通販|フリマ/i, ['買い物', 'ネットショッピング', '買い物']],
  [/動画配信|\bvideo streaming\b/i, ['娯楽', '動画配信']],
  [/音楽配信|\bmusic streaming\b/i, ['娯楽', '音楽配信']],
  [/鉄道|路線バス|交通系ic|\brailway\b/i, ['生活', '交通', '交通系IC']],
];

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

function serviceIdentity(account) {
  const name = normalizeName(account.service_name);
  const host = hostname(account.login_url);
  const appId = parseAppStoreUrl(account.app_store_url)?.id;
  const byId = appId ? namedServices.find((site) => site.appStoreId === appId) : null;
  const matches = new Set([byId, findSiteByName(name), findSiteByUrl(account.login_url)].filter(Boolean));
  return { name, host, appId, site: matches.values().next().value, conflicting: matches.size > 1 };
}

function matchesService(current, saved) {
  if (saved.conflicting) return false;
  if (current.appId && saved.appId) return current.appId === saved.appId;
  if (current.site && saved.site) return current.site === saved.site;
  if (current.host && saved.host) return current.host === saved.host;
  return Boolean(current.name && current.name === saved.name);
}

function configuredSuggestion(values, fallback, options = []) {
  if (values.size > 1) return '';
  const candidates = values.size ? values : fallback;
  for (const candidate of candidates) {
    const option = options.find((value) => normalizeName(value) === normalizeName(candidate));
    if (option) return option;
  }
  return '';
}

export function suggestAccountClassification(account, accounts, options, { genre, useDefaults = true } = {}) {
  const identity = serviceIdentity(account);
  if (identity.conflicting || !(identity.name || identity.host || identity.appId))
    return { category: '', purposeType: '' };

  const categories = new Set();
  const purposeTypes = new Set();
  for (const saved of accounts) {
    if (account.id && account.id === saved.id) continue;
    if (!matchesService(identity, serviceIdentity(saved))) continue;
    if (saved.category?.trim()) categories.add(normalizeName(saved.category));
    if (!saved.is_app_only && saved.purpose_type?.trim()) purposeTypes.add(normalizeName(saved.purpose_type));
  }
  const nameHints = nameRules.filter(([pattern]) => pattern.test(identity.name)).map(([, hints]) => hints);
  const nameCategories = new Set(nameHints.map(([category]) => category));
  const genreKey = normalizeName(genre);
  const genreHints = Object.hasOwn(categoryByAppStoreGenre, genreKey) ? categoryByAppStoreGenre[genreKey] : [];
  const category = identity.site?.category || (nameCategories.size === 1 ? nameHints[0][0] : genreHints[0]);
  const purposes = [
    ...(recommendedPurposeTypes[identity.site?.name] ?? []),
    ...(nameCategories.size === 1 ? nameHints.flatMap(([, ...types]) => types) : []),
    ...(genreHints[0] === category ? genreHints.slice(1) : []),
    ...(purposeByCategory[category] ?? []),
    ...(useDefaults ? ['個人用'] : []),
  ];
  return {
    category: configuredSuggestion(categories, category ? [category] : useDefaults ? ['その他'] : [], options.category),
    purposeType: configuredSuggestion(purposeTypes, purposes, options.purpose_type),
  };
}
