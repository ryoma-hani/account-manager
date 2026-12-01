export const emailTwoFactorMethod = 'メールアドレス';
export const twoFactorMaxLength = 100;
export const twoFactorEmailMaxLength = twoFactorMaxLength - `${emailTwoFactorMethod}::`.length;

export function parseTwoFactor(value = '') {
  const [method, ...details] = String(value ?? '').split('::');
  if (method === 'SMS' && details.length >= 2) {
    return { method, carrier: details.slice(0, -1).join('::'), phoneNumber: details.at(-1) };
  }
  if (method === '認証アプリ') return { method, appName: details.join('::') };
  if (method === emailTwoFactorMethod) return { method, email: details.join('::') };
  return { method: String(value ?? '') };
}

export function displayTwoFactor(value) {
  const { method, carrier, phoneNumber, appName, email } = parseTwoFactor(value);
  const detail = phoneNumber ? `${carrier} ${phoneNumber}` : appName || email;
  return detail ? `${method}（${detail}）` : method;
}
