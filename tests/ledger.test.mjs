import test from 'node:test';
import assert from 'node:assert/strict';
import {
  reviewStatus,
  hasSettingNotice,
  dateDay,
  displayDate,
  filterAccounts,
  matchesAccessMethod,
  isSocialLoginAccount,
  socialLoginAccountIds,
  safeUrl,
  validateAccount,
  blankAccount,
  accountPayload,
  duplicateAccountDraft,
  accountPurposeType,
  choicesFor,
} from '../js/utils/ledger.js';
import { normalizeOptions, normalizeStorageLocation, freshOptions } from '../js/config/options.js';
import {
  findSiteByUrl,
  popularApps,
  suggestAccountClassification,
} from '../js/config/site-catalog.js';
import { storageLinks } from '../js/config/storage-links.js';
import { readAppStoreDraft } from '../js/utils/app-store-draft.js';
import { lookupAppStoreApp, lookupAppStoreIcons, searchAppStore } from '../js/services/app-store.js';
import { iphoneAppStoreLink, verifiedMobileAppLink } from '../js/config/mobile-app-links.js';
import { displayTwoFactor, parseTwoFactor, emailTwoFactorMethod, twoFactorEmailMaxLength } from '../js/utils/two-factor.js';

const account = {
  ...blankAccount(),
  service_name: 'GitHub',
  login_id: 'Sample.User',
  storage_location: '1Password',
  two_factor: '認証アプリ',
  category: '開発',
  last_reviewed_on: '2026-07-29',
};

test('App Storeの共有リンクを公開アプリIDで照合する', () => {
  const suicaUrl = 'https://apps.apple.com/jp/app/suica/id1156875272?pt=123&ct=share';
  const draft = readAppStoreDraft('#app-store=' + suicaUrl);
  assert.equal(draft.site.name, 'モバイルSuica');
  assert.deepEqual(suggestAccountClassification({ service_name: draft.site.name }, [], {
    category: ['生活'], purpose_type: ['個人用'],
  }), { category: '生活', purposeType: '個人用' });
  assert.equal(readAppStoreDraft('#app-store=' + encodeURIComponent(suicaUrl)).site, draft.site);
  assert.deepEqual(readAppStoreDraft('#app-store=https://apps.apple.com/app/id123'), {
    valid: true,
    id: '123',
    country: 'jp',
    url: 'https://apps.apple.com/jp/app/id123',
    site: undefined,
  });
  assert.equal(readAppStoreDraft('#other'), null);
  for (const url of [
    'https://apps.apple.com.example/app/id1156875272',
    'https://login:password@apps.apple.com/app/id1156875272',
    'https://apps.apple.com/jp/developer/id1156875272',
    'http://apps.apple.com/app/id1156875272',
    'https%3A%2F%2F%',
  ]) {
    assert.deepEqual(readAppStoreDraft('#app-store=' + url), { valid: false });
  }
});

test('App Storeの掲載URLは正規化して保存し、iPhoneだけに表示する', () => {
  const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)' };
  const app = {
    ...account,
    service_name: 'はま寿司',
    has_mobile_app: true,
    is_app_only: true,
    login_url: '',
    app_store_url: 'https://apps.apple.com/jp/app/hamasushi/id1523009390?pt=123#example',
  };
  const canonical = 'https://apps.apple.com/jp/app/id1523009390';
  assert.equal(validateAccount(app), '');
  assert.equal(accountPayload(app).app_store_url, canonical);
  assert.equal(iphoneAppStoreLink(app, iphone), canonical);
  assert.equal(verifiedMobileAppLink(app, iphone)?.label, 'ショートカットで開く');
  for (const userAgent of ['Android', 'iPad', 'Macintosh']) {
    assert.equal(iphoneAppStoreLink(app, { userAgent }), '');
  }
  assert.equal(accountPayload(account).app_store_url, '');
  assert.equal(iphoneAppStoreLink({ ...app, has_mobile_app: false }, iphone), '');
  const invalid = { ...app, app_store_url: 'https://apps.apple.com.example/jp/app/id1523009390' };
  assert.match(validateAccount(invalid), /App Store/);
  assert.equal(iphoneAppStoreLink(invalid, iphone), '');
});

test('候補外の掲載名を公開IDと国コードで取得し、別IDや通信失敗は手入力に戻す', async (t) => {
  const draft = readAppStoreDraft('#app-store=https://apps.apple.com/us/app/id123?pt=456');
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({
      results: [
        { kind: 'software', trackId: 456, trackName: '別のアプリ' },
        { kind: 'software', trackId: 123, trackName: ' Example App ' },
      ],
    }),
  }));
  assert.equal((await lookupAppStoreApp(draft)).name, 'Example App');
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url.href, 'https://itunes.apple.com/lookup?id=123&country=us&entity=software');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.equal(await lookupAppStoreApp({ ...draft, id: '789' }), null);
  fetch.mock.mockImplementation(async () => { throw new Error('offline'); });
  assert.equal(await lookupAppStoreApp(draft), null);
});

test('アプリ名検索は正規の掲載URLとAppleのアイコンだけを取り込む', async (t) => {
  const iconUrl = 'https://is1-ssl.mzstatic.com/image/thumb/Purple/app.png/100x100bb.jpg';
  const fetch = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    json: async () => ({ results: [
      { kind: 'software', trackId: 123, trackName: '架空アプリ', artistName: '提供元', artworkUrl100: iconUrl },
      { kind: 'software', trackId: 456, trackName: '別のアプリ', artworkUrl100: 'https://example.com/track.png' },
      { kind: 'song', trackId: 789, trackName: '対象外' },
    ] }),
  }));
  const results = await searchAppStore('架空アプリ');
  assert.deepEqual(results.map((result) => result.iconUrl), [iconUrl, '']);
  assert.equal(results[0].developer, '提供元');
  assert.equal(results[0].appStoreUrl, 'https://apps.apple.com/jp/app/id123');
  assert.equal(fetch.mock.calls[0].arguments[0].searchParams.get('term'), '架空アプリ');
  assert.equal(accountPayload({ app_store_url: results[0].appStoreUrl, app_store_icon_url: iconUrl }).app_store_icon_url, iconUrl);
  assert.equal(accountPayload({ app_store_icon_url: iconUrl }).app_store_icon_url, '');
  fetch.mock.mockImplementation(async () => ({ ok: false }));
  await assert.rejects(searchAppStore('架空アプリ'));
});

test('登録済みアプリのアイコンは国と公開IDでまとめて照合する', async (t) => {
  const icon = 'https://is1-ssl.mzstatic.com/image/thumb/Purple/app.jpg';
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.searchParams.get('country') === 'us') throw new Error('offline');
    return { ok: true, json: async () => ({ results: [
      { kind: 'software', trackId: 123, trackName: '例', artworkUrl100: icon },
      { kind: 'software', trackId: 999, trackName: '照合外', artworkUrl100: icon },
    ] }) };
  });
  const jp = 'https://apps.apple.com/jp/app/id123';
  const icons = await lookupAppStoreIcons([jp, jp, 'https://apps.apple.com/jp/app/id456',
    'https://apps.apple.com/us/app/id123', 'https://example.com/app/id999']);
  assert.deepEqual([...icons], [[jp, icon]]);
  assert.deepEqual(fetch.mock.calls.map((call) => call.arguments[0].searchParams.get('id')), ['123,456', '123']);
});

test('90日まではOK、91日から要点検。時差のある環境でも日付だけで比較する', () => {
  assert.equal(reviewStatus(account, '2026-10-27').label, 'OK');
  assert.equal(
    reviewStatus({ ...account, last_reviewed_on: '2026-07-28' }, '2026-10-27')
      .label,
    '90日超未点検',
  );
  assert.equal(dateDay('2026-10-27') - dateDay('2026-07-29'), 90);
});

test('点検状況はパス更新日だけで判定し、設定の確認を独立して数える', () => {
  const today = '2026-10-27';
  const missing = {
    ...account,
    storage_location: '',
    last_reviewed_on: '',
    two_factor: 'なし',
  };
  const recent = { ...missing, last_reviewed_on: '2026-07-29' };
  const overdue = { ...missing, storage_location: 'Bitwarden', last_reviewed_on: '2026-07-28' };
  const unconfirmed = { ...account, two_factor: '', storage_location: '  ', last_reviewed_on: null };
  const unnamed = { ...missing, service_name: '' };
  assert.equal(reviewStatus(missing, today).label, '未点検');
  assert.equal(reviewStatus(recent, today).label, 'OK');
  assert.equal(reviewStatus(overdue, today).label, '90日超未点検');
  assert.equal(reviewStatus(unnamed, today).label, '');
  assert.equal(hasSettingNotice(unnamed, 'no-two-factor'), false);
  const rows = [account, missing, recent, overdue, unconfirmed];
  assert.deepEqual(filterAccounts(rows, { review: 'needed' }, today), [missing, overdue, unconfirmed]);
  assert.deepEqual(filterAccounts(rows, { review: 'ok' }, today), [account, recent]);
  assert.deepEqual(filterAccounts(rows, { notice: 'no-two-factor' }, today), [missing, recent, overdue]);
  assert.deepEqual(filterAccounts(rows, { notice: 'no-storage' }, today), [missing, recent, unconfirmed]);
});

test('無効な日付や未来の点検日を登録しない', () => {
  assert.equal(dateDay('2026-02-30'), null);
  assert.equal(dateDay('2026-2-1'), null);
  assert.equal(dateDay('2024-02-29') !== null, true);
  assert.ok(
    validateAccount(
      { ...account, last_reviewed_on: '2026-10-28' },
      '2026-10-27',
    ),
  );
});

test('点検日は日付を保ち、更新日時は利用端末の日付で表示する', () => {
  assert.equal(displayDate('2026-10-27'), '2026/10/27');
  const justAfterMidnight = new Date(2026, 9, 27, 0, 15).toISOString();
  assert.equal(displayDate(justAfterMidnight), '2026/10/27');
  assert.equal(displayDate('invalid'), '未設定');
});

test('URLはhttpとhttpsのみ、URL内の資格情報を許可しない', () => {
  assert.equal(
    safeUrl('https://example.com/login'),
    'https://example.com/login',
  );
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('data:text/html,test'), '');
  assert.equal(safeUrl('https://user:secret@example.com'), '');
  assert.equal(safeUrl('/login'), '');
});

test('全半角・大文字小文字を吸収し、複数条件を組み合わせて検索する', () => {
  const rows = [
    account,
    {
      ...account,
      service_name: 'Amazon',
      category: '買い物',
      two_factor: 'なし',
      last_reviewed_on: '',
      billing: '有料',
    },
  ];
  assert.equal(
    filterAccounts(rows, { search: 'ＧＩＴＨＵＢ sample' }).length,
    1,
  );
  assert.equal(
    filterAccounts(
      rows,
      { category: '買い物', review: 'needed' },
      '2026-10-27',
    )[0].service_name,
    'Amazon',
  );
  assert.equal(
    filterAccounts(rows, { search: 'GitHub', category: '買い物' }).length,
    0,
  );
  assert.equal(filterAccounts(rows, { search: '有料' }).length, 0);
});

test('保存対象をホワイトリスト化し、空の点検日はnullにする', () => {
  const payload = accountPayload({
    ...account,
    last_reviewed_on: '',
    id: 'id',
    user_id: 'other',
    billing: '有料',
    unexpected: 'value',
  });
  assert.equal('id' in payload, false);
  assert.equal('user_id' in payload, false);
  assert.equal('billing' in payload, false);
  assert.equal('unexpected' in payload, false);
  assert.equal(payload.last_reviewed_on, null);
  assert.equal(payload.has_mobile_app, false);
  assert.equal(accountPayload({ ...account, has_mobile_app: true }).has_mobile_app, true);
});

test('複製の下書きは登録情報を引き継いで新規登録にし、パス更新日を空欄にする', () => {
  const original = {
    ...account,
    id: 'original', user_id: 'owner', updated_at: '2026-12-01', created_at: '2026-11-01',
    login_url: '', is_app_only: true, has_mobile_app: true,
    app_store_url: 'https://apps.apple.com/jp/app/id1156875272',
    app_store_icon_url: 'https://is1-ssl.mzstatic.com/image/thumb/example.png',
    uses_social_login: true, social_login_account_id: 'personal', second_social_login_account_id: 'work',
    registered_phone_carrier: '楽天モバイル', registered_phone_number: '090-0000-0000',
    two_factor: 'SMS::povo::080-0000-0000', storage_item: '旧保管先項目名',
    last_reviewed_on: '2026-11-20', purpose_description: '用途の説明', notes: 'メモ',
  };
  const draft = duplicateAccountDraft(original);
  assert.deepEqual(draft, { ...accountPayload(original), last_reviewed_on: '', storage_item: '' });
  for (const key of ['id', 'user_id', 'updated_at', 'created_at']) assert.equal(key in draft, false);
  assert.equal(validateAccount(draft), '');
  assert.equal(accountPayload(draft).last_reviewed_on, null);
  const web = duplicateAccountDraft({ ...original, is_app_only: false, has_mobile_app: true, login_url: 'https://example.com/login' });
  assert.equal(web.login_url, 'https://example.com/login');
  assert.equal(web.is_app_only, false);
  draft.login_id = 'changed';
  assert.equal(original.login_id, account.login_id);
  assert.equal(original.last_reviewed_on, '2026-11-20');
});

test('Webとアプリの併用は両方の利用方法に含める', () => {
  const web = { ...account, login_url: 'https://example.com/login' };
  const app = { ...account, has_mobile_app: true };
  const both = { ...web, has_mobile_app: true };
  const rows = [web, app, both];
  assert.deepEqual(rows.filter((row) => matchesAccessMethod(row, 'web')), [web, both]);
  assert.deepEqual(rows.filter((row) => matchesAccessMethod(row, 'app')), [app, both]);
  assert.equal(matchesAccessMethod(account, 'app'), false);
  assert.equal(matchesAccessMethod({ ...app, login_url: 'javascript:alert(1)' }, 'web'), false);
});

test('アプリのみは明示的に保存し、同じ登録のWeb移行にURLとアプリ対応を要求する', () => {
  const legacy = { ...account, has_mobile_app: true, login_url: '' };
  assert.equal(accountPayload(legacy).is_app_only, false);
  const app = { ...legacy, is_app_only: true };
  assert.equal(accountPayload(app).is_app_only, true);
  assert.equal(validateAccount(app), '');
  assert.ok(validateAccount({ ...app, has_mobile_app: false }));
  assert.ok(validateAccount({ ...app, login_url: 'https://example.com' }));
  assert.ok(validateAccount(legacy, undefined, app));
  const moved = { ...legacy, is_app_only: false, login_url: 'https://example.com', storage_location: 'Bitwarden' };
  assert.equal(validateAccount(moved, undefined, app), '');
  assert.ok(validateAccount({ ...moved, has_mobile_app: false }, undefined, app));
});

test('パスキーの保管先はSMSやパスワード保管場所から独立し、既存行は空欄になる', () => {
  const original = { storage_location: '紙のノート', two_factor: 'SMS' };
  assert.equal(accountPayload(original).passkey_location, '');
  const payload = accountPayload({ ...original, passkey_location: ' Bitwarden ' });
  assert.equal(payload.passkey_location, 'Bitwarden');
  assert.equal(payload.two_factor, original.two_factor);
  assert.equal(payload.storage_location, original.storage_location);
  assert.deepEqual(normalizeOptions({ category: ['仕事'] }).passkey_location,
    ['iCloudキーチェーン', 'Bitwarden']);
});

test('アプリの登録電話番号はSMSとは独立して保存し、Web利用追加でも保持する', () => {
  const app = {
    ...account, is_app_only: true, has_mobile_app: true, login_url: '',
    registered_phone_carrier: '楽天モバイル', registered_phone_number: '090-0000-0000',
    two_factor: 'SMS::povo::080-0000-0000',
  };
  assert.equal(accountPayload(account).registered_phone_number, '');
  assert.equal(validateAccount(app), '');
  assert.equal(accountPayload(app).registered_phone_number, '090-0000-0000');
  assert.equal(accountPayload(app).registered_phone_carrier, '楽天モバイル');
  assert.equal(accountPayload({ ...app, two_factor: 'なし' }).registered_phone_number, '090-0000-0000');
  assert.equal(accountPayload({ ...app, registered_phone_number: '', registered_phone_carrier: '' }).two_factor, app.two_factor);
  assert.equal(accountPayload({ ...app, is_app_only: false, login_url: 'https://example.com' }).registered_phone_number, '090-0000-0000');
  assert.ok(validateAccount({ ...app, registered_phone_number: '' }));
  assert.ok(validateAccount({ ...app, registered_phone_carrier: '' }));
  assert.ok(validateAccount({ ...app, registered_phone_number: 'invalid' }));
});

test('選択肢から削除しても既存の値を編集でき、初期値の参照を共有しない', () => {
  const options = normalizeOptions({
    category: ['  個人  ', '個人', '', 42],
    status: [],
  });
  assert.deepEqual(options.category, ['個人']);
  assert.ok(options.status.length);
  assert.deepEqual(choicesFor('category', options, '以前のカテゴリ'), [
    '個人',
    '以前のカテゴリ',
  ]);
  const first = freshOptions();
  first.category.push('追加');
  assert.equal(freshOptions().category.includes('追加'), false);
});

test('用途はカテゴリとメモとは別に保存し、未設定を指定して絞り込める', () => {
  const existing = { ...account, notes: '補足メモ' };
  const work = accountPayload({
    ...existing,
    purpose_type: ' 仕事用 ',
    purpose_description: ' 共有カレンダーを管理する。 ',
  });
  assert.equal(work.purpose_type, '仕事用');
  assert.equal(work.purpose_description, '共有カレンダーを管理する。');
  assert.equal(work.notes, existing.notes);
  const rows = [existing, work];
  assert.deepEqual(filterAccounts(rows, { purpose: null }), rows);
  assert.deepEqual(filterAccounts(rows, { purpose: '' }), [existing]);
  assert.deepEqual(filterAccounts(rows, { purpose: '仕事用', category: '開発' }), [work]);
  assert.deepEqual(filterAccounts(rows, { purpose: '仕事用', category: '生活' }), []);
  assert.deepEqual(filterAccounts(rows, { search: '共有カレンダー' }), [work]);
});

test('ノートンの旧名と新名を1つの選択肢にまとめ、同じWeb版を開く', () => {
  const legacy = 'ノートン パスワード マネージャー';
  const normalized = normalizeStorageLocation('ノートン　パスワード　マネージャー');
  assert.equal(normalized, 'ノートンPM');
  assert.equal(storageLinks[normalized].web, storageLinks[legacy].web);
  assert.deepEqual(normalizeOptions({ storage_location: [legacy, 'Bitwarden', normalized] }).storage_location,
    [normalized, 'Bitwarden']);
  assert.deepEqual(normalizeOptions({ storage_location: ['Bitwarden'] }).storage_location,
    ['Bitwarden']);
});

test('認証メールの受け取り先を登録・表示し、旧来の2段階認証も読める', () => {
  const email = 'verify@example.com';
  const saved = `${emailTwoFactorMethod}::${email}`;
  assert.deepEqual(parseTwoFactor(saved), { method: emailTwoFactorMethod, email });
  assert.equal(displayTwoFactor(saved), `メールアドレス（${email}）`);
  assert.equal(accountPayload({ ...account, two_factor: saved }).two_factor, saved);
  assert.equal(`${emailTwoFactorMethod}::`.length + twoFactorEmailMaxLength, 100);
  assert.equal(displayTwoFactor('SMS::povo::090-0000-0000'), 'SMS（povo 090-0000-0000）');
  assert.equal(displayTwoFactor('認証アプリ::Google Authenticator'), '認証アプリ（Google Authenticator）');
  assert.equal(displayTwoFactor('セキュリティキー'), 'セキュリティキー');
  assert.equal(displayTwoFactor('SMS'), 'SMS');
});

test('保存済みの認証方法の設定にもメールアドレスを追加して旧選択肢を外す', () => {
  assert.deepEqual(normalizeOptions({ two_factor: ['SMS', 'セキュリティキー', 'カスタム'] }).two_factor,
    ['SMS', 'カスタム', emailTwoFactorMethod]);
  assert.deepEqual(normalizeOptions({ two_factor: [emailTwoFactorMethod] }).two_factor, [emailTwoFactorMethod]);
  assert.equal(freshOptions().two_factor.includes('セキュリティキー'), false);
});

test('ソーシャルログインの未確認・なし・ありを区別し、自己参照と選択漏れを防ぐ', () => {
  const linked = { ...account, id: 'service', uses_social_login: true, social_login_account_id: 'personal-google' };
  assert.equal(accountPayload({}).uses_social_login, null);
  assert.equal(validateAccount(linked), '');
  assert.equal(accountPayload(linked).social_login_account_id, 'personal-google');
  assert.equal(accountPayload(linked).second_social_login_account_id, null);
  assert.deepEqual(socialLoginAccountIds(linked), ['personal-google']);
  assert.ok(validateAccount({ ...linked, social_login_account_id: null }));
  assert.ok(validateAccount({ ...linked, social_login_account_id: linked.id }));
  const two = { ...linked, second_social_login_account_id: 'work-google' };
  assert.equal(validateAccount(two), '');
  assert.equal(accountPayload(two).second_social_login_account_id, 'work-google');
  assert.deepEqual(socialLoginAccountIds(two), ['personal-google', 'work-google']);
  assert.ok(validateAccount({ ...two, social_login_account_id: null }));
  assert.ok(validateAccount({ ...two, second_social_login_account_id: linked.id }));
  assert.ok(validateAccount({ ...two, second_social_login_account_id: linked.social_login_account_id }));
  assert.deepEqual(filterAccounts([two], { search: 'work-google' }), []);
  for (const status of [false, null]) {
    const payload = accountPayload({ ...two, uses_social_login: status });
    assert.equal(payload.uses_social_login, status);
    assert.equal(payload.social_login_account_id, null);
    assert.equal(payload.second_social_login_account_id, null);
    assert.deepEqual(socialLoginAccountIds(payload), []);
  }
});

test('ソーシャルログインの候補は指定された6種類で、独自のアカウント名にも対応する', () => {
  const candidates = [
    'LINE', 'Apple ID', 'Yahoo! JAPAN ID', 'Facebook',
    'Ｘ（旧Twitter）', '家計用googleアカウント', '個人用グーグルアカウント',
  ];
  for (const service_name of candidates) assert.equal(isSocialLoginAccount({ service_name }), true, service_name);
  for (const service_name of ['GitHub', 'Figma', 'Netflix', 'Google Authenticator']) {
    assert.equal(isSocialLoginAccount({ service_name }), false, service_name);
  }
  assert.equal(isSocialLoginAccount({ service_name: '仕事用', login_url: 'https://accounts.google.com/' }), true);
  assert.equal(isSocialLoginAccount({ service_name: '仕事用', login_url: 'https://accounts.google.com.example.com/' }), false);
});

test('拡張機能の下書きは候補サイトを解決し、選択したID以外の情報を取り込まない', async () => {
  const { extensionDraftValues } = await import('../js/utils/extension-draft.js');
  assert.deepEqual(extensionDraftValues({
    sourceOrigin: 'https://github.com/signup?token=example#step',
    loginId: ' sample@example.com ',
    password: 'ignored',
    id: 'ignored',
  }), {
    service_name: 'GitHub',
    login_url: 'https://github.com/login',
    login_id: 'sample@example.com',
  });
  assert.deepEqual(extensionDraftValues({
    sourceOrigin: 'https://example.test/verify/example?token=example',
    loginId: 'multiple\nlines',
  }), {
    service_name: 'example.test',
    login_url: 'https://example.test/',
    login_id: '',
  });
  assert.equal(extensionDraftValues({ sourceOrigin: 'javascript:alert(1)' }), null);
});

test('新規の用途種別は同じサービスの記録を優先し、複数用途の場合は空欄にする', () => {
  const amazon = { service_name: 'Amazon', login_url: 'https://www.amazon.co.jp/', purpose_type: '家族用' };
  const options = { category: ['買い物', 'その他'], purpose_type: ['個人用', '家族用', 'ﾈｯﾄｼｮｯﾋﾟﾝｸﾞ'] };
  const purpose = (account, saved = [], selections = options) =>
    suggestAccountClassification(account, saved, selections).purposeType;
  assert.equal(purpose(amazon), 'ﾈｯﾄｼｮｯﾋﾟﾝｸﾞ');
  assert.equal(purpose({ login_url: 'https://www.amazon.com/' }, [amazon]), '家族用');
  assert.equal(purpose(amazon, [amazon], { purpose_type: ['個人用'] }), '');
  assert.equal(purpose(amazon, [amazon, { ...amazon, purpose_type: '個人用' }]), '');
  assert.equal(purpose({ service_name: 'Netflix', login_url: 'https://amazon.co.jp/' }), '');
  assert.equal(purpose({ service_name: '未知のサービス', login_url: 'https://example.org/' }), '個人用');
});

test('アプリ候補はログインURLなしでも分類し、登録済みの用途を優先する', () => {
  const suica = popularApps.find((app) => app.name === 'モバイルSuica');
  assert.equal(suica?.url, undefined);
  const options = { category: ['生活'], purpose_type: ['交通系IC', '個人用', '仕事用'] };
  assert.deepEqual(suggestAccountClassification({ service_name: 'スイカ' }, [], options),
    { category: '生活', purposeType: '交通系IC' });
  const saved = [{ service_name: 'スイカ', purpose_type: '仕事用' }];
  assert.equal(suggestAccountClassification({ service_name: suica.name }, saved, options).purposeType, '仕事用');
  assert.equal(findSiteByUrl('https://www.jreast.co.jp/mobilesuica/'), undefined);
});

test('既知でないWebやアプリにも種類や過去の登録から分類を提案する', () => {
  const options = {
    category: ['買い物', '生活', '金融・決済', 'その他'],
    purpose_type: ['個人用', '仕事用', '銀行', 'ネットショッピング', '決済', '旅行'],
  };
  const bank = { service_name: 'サンプル銀行', login_url: 'https://example.org/login' };
  assert.deepEqual(suggestAccountClassification(bank, [], options), { category: '金融・決済', purposeType: '銀行' });
  const app = { service_name: 'ホームセンターナフコ', app_store_url: 'https://apps.apple.com/jp/app/id1416956158' };
  assert.deepEqual(suggestAccountClassification(app, [], options, { genre: 'Lifestyle' }),
    { category: '買い物', purposeType: 'ネットショッピング' });
  assert.deepEqual(suggestAccountClassification({ service_name: '架空アプリ' }, [], options, { genre: 'Travel' }),
    { category: '生活', purposeType: '旅行' });
  assert.deepEqual(suggestAccountClassification(app, [{ ...app, service_name: '別名', category: '生活', purpose_type: '仕事用' }], options),
    { category: '生活', purposeType: '仕事用' });
  assert.deepEqual(suggestAccountClassification({ service_name: '未知のサービス' }, [], options),
    { category: 'その他', purposeType: '個人用' });
  assert.deepEqual(suggestAccountClassification({}, [], options), { category: '', purposeType: '' });
});

test('アプリのみの用途種別は表示と保存で固定し、Web向けの候補から除外する', () => {
  const app = { ...account, service_name: 'Amazon', login_url: '', has_mobile_app: true, is_app_only: true, purpose_type: '家族用' };
  assert.equal(accountPurposeType(app), 'アプリ');
  assert.equal(accountPayload(app).purpose_type, 'アプリ');
  assert.equal(accountPayload({ ...app, is_app_only: false }).purpose_type, '家族用');
  const options = { category: ['買い物'], purpose_type: ['アプリ', '個人用'] };
  assert.equal(suggestAccountClassification({ service_name: 'Amazon' }, [accountPayload(app)], options).purposeType, '個人用');
});

test('設定の確認の開閉状態を利用者ごとに共有し、同時保存でも他の設定を保持する', async () => {
  const savedPhone = { id: 'phone-1', carrier: 'サンプル', phone_number: '090-0000-0000' };
  const rows = new Map([
    ['owner', { options: { category: ['生活'], phone_lines: [savedPhone] }, updated_at: '1' }],
  ]);
  let timestamp = 1;
  let conflicts = 0;
  const previousWindow = globalThis.window;
  globalThis.window = { supabase: { createClient: () => ({
    from(table) {
      assert.equal(table, 'user_settings');
      const conditions = {};
      let operation = 'read';
      let payload;
      const query = {
        select() { return query; },
        eq(key, value) { conditions[key] = value; return query; },
        update(value) { operation = 'update'; payload = value; return query; },
        insert(value) { operation = 'insert'; payload = value; return query; },
        async maybeSingle() {
          const row = rows.get(conditions.user_id);
          if (operation === 'read') return { data: structuredClone(row ?? null), error: null };
          if (row?.updated_at !== conditions.updated_at) {
            conflicts++;
            return { data: null, error: null };
          }
          const updated = { options: payload.options, updated_at: String(++timestamp) };
          rows.set(conditions.user_id, updated);
          return { data: structuredClone(updated), error: null };
        },
        async single() {
          assert.equal(operation, 'insert');
          if (rows.has(payload.user_id)) {
            conflicts++;
            return { data: null, error: { code: '23505' } };
          }
          const inserted = { options: payload.options, updated_at: String(++timestamp) };
          rows.set(payload.user_id, inserted);
          return { data: structuredClone(inserted), error: null };
        },
      };
      return query;
    },
  }) } };
  try {
    const { readUserSettings, writeOptions, writePhoneLines, writeSettingsCheckOpen } =
      await import('../js/services/accounts.js');
    assert.equal((await readUserSettings('owner')).settingsCheckOpen, null);
    await Promise.all([
      writeSettingsCheckOpen(false, 'owner'),
      writeOptions({ ...freshOptions(), category: ['仕事'] }, 'owner'),
      writePhoneLines([{ ...savedPhone, carrier: '変更済み' }], 'owner'),
    ]);
    const result = await readUserSettings('owner');
    assert.equal(result.settingsCheckOpen, false);
    assert.deepEqual(result.options.category, ['仕事']);
    assert.equal(result.phoneLines[0].carrier, '変更済み');
    assert.ok(conflicts > 0);
    assert.equal(await writeSettingsCheckOpen(true, 'owner', true), false);
    assert.equal((await readUserSettings('owner')).settingsCheckOpen, false);
    await Promise.all([
      writeSettingsCheckOpen(true, 'other'),
      writePhoneLines([savedPhone], 'other'),
    ]);
    assert.equal((await readUserSettings('other')).settingsCheckOpen, true);
    assert.deepEqual((await readUserSettings('other')).phoneLines, [savedPhone]);
    assert.equal((await readUserSettings('owner')).settingsCheckOpen, false);
    await writeSettingsCheckOpen(true, 'owner');
    assert.equal((await readUserSettings('owner')).settingsCheckOpen, true);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
