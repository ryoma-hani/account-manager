import { blankAccount, todayString } from '../utils/ledger.js?v=17';

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return todayString(date);
}

export function demoAccounts() {
  const examples = [
    [
      'はま寿司',
      '生活',
      '',
      '',
      '利用中',
      null,
      '',
      { app_store_url: 'https://apps.apple.com/jp/app/id1523009390' },
    ],
    [
      'Notion',
      '仕事',
      '1Password',
      'メールアドレス::notion-2fa@example.com',
      '利用中',
      8,
      'Notion / 個人用',
      { has_mobile_app: true, uses_social_login: true, social_login_account_id: 'sample-4', second_social_login_account_id: 'sample-5' },
    ],
    [
      'GitHub',
      '開発',
      '1Password',
      'パスキー',
      '利用中',
      3,
      'GitHub / 仕事用',
      { purpose_type: '仕事用', purpose_description: '共同プロジェクトのコードと課題を管理する。' },
    ],
    [
      '個人用Googleアカウント',
      '生活',
      'iCloudキーチェーン',
      '認証アプリ::Google Authenticator',
      '利用中',
      14,
      'Google アカウント',
      {
        login_id: 'personal@example.com',
        registered_email: 'personal@example.com',
        purpose_type: '個人用',
        purpose_description: '個人メールと写真のバックアップに使う。',
      },
    ],
    [
      '仕事用Googleアカウント',
      '生活',
      'Bitwarden',
      '認証アプリ::Google Authenticator',
      '利用中',
      14,
      '',
      {
        login_id: 'work@example.com',
        registered_email: 'work@example.com',
        purpose_type: '仕事用',
        purpose_description: '仕事の連絡と共有カレンダーの管理に使う。',
      },
    ],
    [
      'Amazon',
      '買い物',
      'Bitwarden',
      'なし',
      '利用中',
      32,
      'Amazon / 買い物',
      { purpose_type: '家族用', purpose_description: '家族で使う日用品を注文する。' },
    ],
    [
      'Figma',
      '仕事',
      'ノートンPM',
      '認証アプリ::Google Authenticator',
      '利用中',
      103,
      'Figma / デザイン',
      { uses_social_login: true, social_login_account_id: 'sample-5' },
    ],
    [
      'Netflix',
      '娯楽',
      'iCloudキーチェーン',
      'なし',
      '解約予定',
      45,
      'Netflix',
    ],
    [
      'サンプル銀行',
      '金融・決済',
      '',
      '認証アプリ',
      '利用中',
      null,
      '',
    ],
    [
      'サンプルSNS',
      'SNS',
      'Bitwarden',
      'SMS::povo::080-0000-0000',
      '休眠',
      null,
      'SNS / 個人用',
      {
        is_app_only: true, uses_social_login: true, social_login_account_id: 'sample-5',
        registered_phone_carrier: '楽天モバイル', registered_phone_number: '090-0000-0000',
      },
    ],
  ];
  return examples.map(
    (
      [
        service_name,
        category,
        storage_location,
        two_factor,
        status,
        days,
        storage_item,
        details,
      ],
      index,
    ) => ({
      ...blankAccount(),
      id: `sample-${index + 1}`,
      user_id: 'sample',
      service_name,
      category,
      storage_location,
      two_factor,
      status,
      storage_item,
      login_url: service_name === 'はま寿司'
        ? 'https://my.hama-sushi.co.jp/'
        : service_name === 'サンプルSNS' ? '' : 'https://example.com/login',
      has_mobile_app: ['Notion', 'Amazon', 'Netflix', 'サンプルSNS', 'はま寿司'].includes(service_name),
      login_id: service_name === 'GitHub' ? 'sample-user' : 'sample@example.com',
      registered_email: 'sample@example.com',
      last_reviewed_on: days === null ? null : daysAgo(days),
      notes: '表示確認用の架空のデータです。',
      ...details,
      created_at: `${daysAgo(index + 1)}T09:00:00+09:00`,
      updated_at: `${daysAgo(index + 1)}T09:00:00+09:00`,
    }),
  );
}

export function demoPhoneLines() {
  return [
    { id: 'sample-phone-1', carrier: '楽天モバイル', phone_number: '090-0000-0000' },
    { id: 'sample-phone-2', carrier: 'povo', phone_number: '080-0000-0000' },
  ];
}
