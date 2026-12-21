import { supabase } from './supabase.js';
import { accountPayload } from '../utils/ledger.js?v=17';
import { normalizeOptions, normalizeStorageLocation } from '../config/options.js?v=6';

const fields = [
  'id', 'user_id', 'service_name', 'login_url', 'app_store_url', 'app_store_icon_url',
  'has_mobile_app', 'is_app_only', 'login_id', 'registered_email', 'uses_social_login',
  'registered_phone_carrier', 'registered_phone_number',
  'social_login_account_id', 'second_social_login_account_id', 'storage_location',
  'storage_item', 'passkey_location', 'two_factor', 'category', 'purpose_type',
  'purpose_description', 'status', 'last_reviewed_on', 'notes', 'created_at', 'updated_at',
].join(',');

function normalizeAccount(account) {
  return { ...account, storage_location: normalizeStorageLocation(account.storage_location) };
}

const disclosureWrites = new Map();

export async function readSocialServicesOpen(accountId, userId) {
  await disclosureWrites.get(accountId)?.catch(() => {});
  const { data, error } = await supabase.from('account_disclosure_preferences')
    .select('social_services_open').eq('account_id', accountId).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data?.social_services_open ?? null;
}

export async function writeSocialServicesOpen(accountId, userId, open, onlyIfMissing = false) {
  const previous = disclosureWrites.get(accountId);
  const write = (async () => {
    await previous?.catch(() => {});
    const { error } = await supabase.from('account_disclosure_preferences')
      .upsert({ account_id: accountId, user_id: userId, social_services_open: open },
        { onConflict: 'account_id', ignoreDuplicates: onlyIfMissing });
    if (error) throw error;
  })();
  disclosureWrites.set(accountId, write);
  try {
    await write;
  } finally {
    if (disclosureWrites.get(accountId) === write) disclosureWrites.delete(accountId);
  }
}

export async function listAccounts(userId) {
  const result = [];
  // Supabaseの1リクエストの件数上限を超える場合も一覧から漏らさない。
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase
      .from('accounts')
      .select(fields)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + 499);
    if (error) throw error;
    result.push(...data.map(normalizeAccount));
    if (data.length < 500) return result;
  }
}

export async function upsertAccount(account, userId, previous = account) {
  const payload = normalizeAccount(accountPayload(account));
  const query = account.id
    ? supabase
        .from('accounts')
        .update(payload)
        .eq('id', account.id)
        .eq('user_id', userId)
        .eq('is_app_only', previous.is_app_only === true)
    : supabase.from('accounts').insert({ ...payload, user_id: userId });
  const { data, error } = await query.select(fields).single();
  if (error) throw error;
  return normalizeAccount(data);
}

export async function removeAccount(id, userId) {
  const { data, error } = await supabase
    .from('accounts')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)
    .select('id')
    .single();
  if (error) throw error;
  return data;
}

export async function reviewAccount(id, userId, date) {
  const { data, error } = await supabase
    .from('accounts')
    .update({ last_reviewed_on: date })
    .eq('id', id)
    .eq('user_id', userId)
    .select(fields)
    .single();
  if (error) throw error;
  return normalizeAccount(data);
}

export async function readUserSettings(userId) {
  const { data, error } = await supabase
    .from('user_settings')
    .select('options')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return {
    options: normalizeOptions(data?.options),
    phoneLines: normalizePhoneLines(data?.options?.phone_lines),
    settingsCheckOpen: typeof data?.options?.settings_check_open === 'boolean'
      ? data.options.settings_check_open : null,
  };
}

// 別の端末で保管場所や電話番号を同時に保存した場合も、変更した項目だけを上書きする。
async function patchUserSettings(userId, makePatch) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: current, error: readError } = await supabase
      .from('user_settings')
      .select('options,updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (readError) throw readError;
    const options = current?.options ?? {};
    const patch = makePatch(options);
    if (patch === null) return options;
    const next = { ...options, ...patch };
    if (current) {
      const { data, error } = await supabase.from('user_settings')
        .update({ options: next })
        .eq('user_id', userId)
        .eq('updated_at', current.updated_at)
        .select('options')
        .maybeSingle();
      if (error) throw error;
      if (data) return data.options;
    } else {
      const { data, error } = await supabase.from('user_settings')
        .insert({ user_id: userId, options: next })
        .select('options')
        .single();
      if (error?.code === '23505') continue;
      if (error) throw error;
      return data.options;
    }
  }
  throw new Error('別の端末で設定が更新されました。もう一度お試しください。');
}

export async function writePhoneLines(phoneLines, userId) {
  const options = await patchUserSettings(userId, () => ({ phone_lines: normalizePhoneLines(phoneLines) }));
  return normalizePhoneLines(options.phone_lines);
}

export async function writeOptions(options, userId) {
  const updated = await patchUserSettings(userId, () => normalizeOptions(options));
  return normalizeOptions(updated);
}

export async function writeSettingsCheckOpen(open, userId, onlyIfMissing = false) {
  const options = await patchUserSettings(userId, (current) => {
    if (onlyIfMissing && typeof current.settings_check_open === 'boolean') return null;
    return { settings_check_open: open };
  });
  return options.settings_check_open;
}

function normalizePhoneLines(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((line) => line && typeof line === 'object')
    .map((line) => ({
      id: typeof line.id === 'string' ? line.id : '',
      carrier: typeof line.carrier === 'string' ? line.carrier.trim().slice(0, 40) : '',
      phone_number: typeof line.phone_number === 'string' ? line.phone_number.trim().slice(0, 30) : '',
    }))
    .filter((line) => line.id && line.carrier && line.phone_number);
}
