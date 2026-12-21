import { emailTwoFactorMethod } from '../utils/two-factor.js';

export const optionFields = Object.freeze([
  {
    key: 'storage_location',
    label: '保管場所',
    description: 'パスワードを保管しているアプリや場所',
  },
  {
    key: 'passkey_location',
    label: 'パスキーの保管先',
    description: 'サービスのパスキーを保存したアプリや場所',
  },
  {
    key: 'two_factor',
    label: '2段階認証',
    description: 'サービスで利用している追加の認証方法。メールアドレスは標準の選択肢です',
  },
  {
    key: 'category',
    label: 'カテゴリ',
    description: 'アカウントを探しやすくするための分類',
  },
  {
    key: 'purpose_type',
    label: '用途種別',
    description: '個人用、仕事用など、アカウントを何に使うかの分類',
  },
  { key: 'status', label: '状態', description: 'サービスの利用状況' },
]);

export const defaultOptions = Object.freeze({
  storage_location: Object.freeze([
    '1Password',
    'iCloudキーチェーン',
    'Bitwarden',
    'ノートンPM',
    'ブラウザ(Chrome等)',
    '紙のノート',
    'その他',
  ]),
  passkey_location: Object.freeze(['iCloudキーチェーン', 'Bitwarden']),
  two_factor: Object.freeze([
    'なし',
    'SMS',
    emailTwoFactorMethod,
    '認証アプリ',
    'パスキー',
  ]),
  category: Object.freeze([
    '仕事',
    '金融・決済',
    '買い物',
    'SNS',
    '開発',
    '娯楽',
    '生活',
    'その他',
  ]),
  purpose_type: Object.freeze(['個人用', '仕事用', '家族用']),
  status: Object.freeze(['利用中', '休眠', '解約予定', '解約済']),
});

export function freshOptions() {
  return {
    ...Object.fromEntries(
    optionFields.map(({ key }) => [key, [...defaultOptions[key]]]),
    ),
    social_login_account_ids: [],
  };
}

export function normalizeStorageLocation(value) {
  const label = (value ?? '').trim();
  return label.replace(/\s+/g, '') === 'ノートンパスワードマネージャー'
    ? 'ノートンPM'
    : label;
}

export function normalizeOptions(value) {
  const result = freshOptions();
  result.social_login_account_ids = Array.isArray(value?.social_login_account_ids)
    ? [...new Set(value.social_login_account_ids.filter((id) => typeof id === 'string' && id.trim()).map((id) => id.trim()))]
    : [];
  for (const { key } of optionFields) {
    if (Array.isArray(value?.[key])) {
      const cleaned = [
        ...new Set(
          value[key]
            .filter((item) => typeof item === 'string')
            .map((item) => key === 'storage_location' ? normalizeStorageLocation(item) : item.trim())
            .filter((item) => item && (key !== 'two_factor' || item !== 'セキュリティキー')),
        ),
      ];
      if (cleaned.length) result[key] = cleaned;
    }
  }
  if (!result.two_factor.includes(emailTwoFactorMethod))
    result.two_factor.push(emailTwoFactorMethod);
  return result;
}
