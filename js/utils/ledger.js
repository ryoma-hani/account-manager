import { parseAppStoreUrl, safeAppStoreIconUrl } from './app-store-url.js?v=2';

const dayMs = 86400000;
export const appOnlyPurposeType = 'アプリ';

export function accountPurposeType(account) {
  return account.is_app_only === true ? appOnlyPurposeType : account.purpose_type ?? '';
}

export function todayString(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

export function dateDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return null;
  return date.getTime() / dayMs;
}

export function reviewStatus(account, today = todayString()) {
  if (!account.service_name?.trim())
    return { label: '', tone: 'muted', needsReview: false };
  const reviewed = dateDay(account.last_reviewed_on);
  if (reviewed === null)
    return { label: '未点検', tone: 'neutral', needsReview: true };
  if (dateDay(today) - reviewed > 90)
    return { label: '90日超未点検', tone: 'warning', needsReview: true };
  return { label: 'OK', tone: 'success', needsReview: false };
}

export function hasSettingNotice(account, notice) {
  if (!account.service_name?.trim()) return false;
  if (notice === 'no-two-factor') return account.two_factor === 'なし';
  if (notice === 'no-storage') return !account.storage_location?.trim();
  return false;
}

export function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : '';
  } catch {
    return '';
  }
}

export function displayHost(value) {
  const url = safeUrl(value);
  return url ? new URL(url).hostname.replace(/^www\./, '') : '';
}

export function matchesAccessMethod(account, method) {
  const hasApp = account.has_mobile_app === true;
  if (method === 'app') return hasApp;
  if (method === 'web') return !!safeUrl(account.login_url);
  return true;
}

export function displayDate(value) {
  if (!value) return '未設定';
  // 点検日はそのまま、DBのタイムスタンプは利用端末の日付に変換する。
  let day = value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '未設定';
    day = todayString(date);
  }
  return dateDay(day) === null ? '未設定' : day.replaceAll('-', '/');
}

export function blankAccount() {
  return {
    service_name: '',
    login_url: '',
    app_store_url: '',
    app_store_icon_url: '',
    has_mobile_app: false,
    is_app_only: false,
    login_id: '',
    registered_email: '',
    registered_phone_carrier: '',
    registered_phone_number: '',
    uses_social_login: null,
    social_login_account_id: null,
    second_social_login_account_id: null,
    storage_location: '',
    passkey_location: '',
    storage_item: '',
    two_factor: '',
    category: '',
    purpose_type: '',
    purpose_description: '',
    status: '利用中',
    last_reviewed_on: '',
    notes: '',
  };
}

export function accountPayload(account) {
  const defaults = blankAccount();
  const payload = Object.fromEntries(
    Object.keys(defaults).map((key) => [
      key,
      typeof defaults[key] === 'boolean' ? account[key] === true : String(account[key] ?? '').trim(),
    ]),
  );
  payload.uses_social_login = typeof account.uses_social_login === 'boolean' ? account.uses_social_login : null;
  payload.social_login_account_id = payload.uses_social_login && account.social_login_account_id
    ? account.social_login_account_id : null;
  payload.second_social_login_account_id = payload.social_login_account_id
    ? account.second_social_login_account_id || null : null;
  payload.last_reviewed_on = payload.last_reviewed_on || null;
  payload.purpose_type = accountPurposeType(payload);
  payload.app_store_url = parseAppStoreUrl(payload.app_store_url)?.url ?? '';
  payload.app_store_icon_url = payload.app_store_url ? safeAppStoreIconUrl(payload.app_store_icon_url) : '';
  return payload;
}

export function duplicateAccountDraft(account) {
  return { ...accountPayload(account), last_reviewed_on: '', storage_item: '' };
}

const socialProviderNames = /(?:^|[^a-z0-9])(?:line|ライン|apple|アップル|yahoo!?\s*japan|ヤフー(?:ジャパン)?|facebook|フェイスブック|x|twitter|google|グーグル)(?:\s*(?:の|旧)?\s*(?:アカウント|account|id|垢)|\s*\(旧?(?:twitter|x)|$)/;
const socialProviderHosts = [
  'access.line.me',
  'account.apple.com',
  'appleid.apple.com',
  'login.yahoo.co.jp',
  'facebook.com',
  'x.com',
  'twitter.com',
  'accounts.google.com',
];

export function isSocialLoginAccount(account) {
  const name = account.service_name.normalize('NFKC').trim().toLowerCase();
  const host = displayHost(account.login_url).replace(/\.$/, '');
  return socialProviderNames.test(name) ||
    socialProviderHosts.some((domain) => host === domain || host.endsWith('.' + domain));
}

export function socialLoginAccountIds(account) {
  return account.uses_social_login === true
    ? [account.social_login_account_id, account.second_social_login_account_id].filter(Boolean)
    : [];
}

export function validateAccount(account, today = todayString(), previous = null) {
  if (!account.service_name.trim()) return 'サービス名を入力してください。';
  if (account.service_name.trim().length > 200)
    return 'サービス名は200文字以内で入力してください。';
  const phoneCarrier = account.registered_phone_carrier?.trim() ?? '';
  const phoneNumber = account.registered_phone_number?.trim() ?? '';
  if (phoneCarrier || phoneNumber) {
    if (!phoneCarrier || phoneCarrier.length > 40 || phoneNumber.length > 30 ||
        !/^0\d{9,10}$/.test(phoneNumber.replace(/[\s-]/g, '')))
      return '登録電話番号を確認してください。';
  }
  if (account.uses_social_login === true) {
    const first = account.social_login_account_id;
    const second = account.second_social_login_account_id;
    if (!first) return 'ログインに使う1つ目のアカウントを選んでください。';
    if (socialLoginAccountIds(account).includes(account.id))
      return 'ログインに使う別のアカウントを選んでください。';
    if (first === second) return '2つ目には1つ目と異なるアカウントを選んでください。';
  }
  if (account.is_app_only && (!account.has_mobile_app || account.login_url))
    return 'アプリのみの登録にはスマホアプリを指定し、ログインURLは空欄にしてください。';
  if (previous?.is_app_only && !account.is_app_only && (!account.has_mobile_app || !safeUrl(account.login_url)))
    return 'アカウント一覧へ移すには、同じアカウントで使うWebログインURLを入力してください。';
  if (account.login_url && !safeUrl(account.login_url))
    return 'ログインURLは、IDやパスワードを含まない http:// または https:// のURLを入力してください。';
  if (account.app_store_url && !parseAppStoreUrl(account.app_store_url))
    return 'App Storeにあるアプリの詳細ページのURLを入力してください。';
  if (account.last_reviewed_on && dateDay(account.last_reviewed_on) === null)
    return 'パス更新日を確認してください。';
  if (account.last_reviewed_on && account.last_reviewed_on > today)
    return 'パス更新日に未来の日付は指定できません。';
  if (account.purpose_type?.trim().length > 100)
    return '用途種別は100文字以内にしてください。';
  if (account.purpose_description?.trim().length > 5000)
    return '用途の説明は5000文字以内で入力してください。';
  return '';
}

export function choicesFor(key, options, current = '') {
  return [...new Set([...(options[key] ?? []), ...(current ? [current] : [])])];
}

export function filterAccounts(accounts, filters, today = todayString()) {
  const query = (filters.search ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('ja')
    .trim();
  const terms = query.split(/\s+/).filter(Boolean);
  return accounts.filter((account) => {
    if (filters.category && account.category !== filters.category) return false;
    if (filters.purpose != null && accountPurposeType(account) !== filters.purpose)
      return false;
    if (filters.status && account.status !== filters.status) return false;
    const review = reviewStatus(account, today);
    if (filters.review === 'needed' && !review.needsReview) return false;
    if (filters.review === 'ok' && review.needsReview) return false;
    if (filters.notice && !hasSettingNotice(account, filters.notice)) return false;
    const searchableAccount = accountPayload(account);
    delete searchableAccount.uses_social_login;
    delete searchableAccount.social_login_account_id;
    delete searchableAccount.second_social_login_account_id;
    delete searchableAccount.storage_item;
    delete searchableAccount.has_mobile_app;
    delete searchableAccount.app_store_icon_url;
    delete searchableAccount.is_app_only;
    const text = Object.values(searchableAccount)
      .join(' ')
      .normalize('NFKC')
      .toLocaleLowerCase('ja');
    return terms.every((term) => text.includes(term));
  });
}
