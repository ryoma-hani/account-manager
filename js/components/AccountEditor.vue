<template>
  <dialog
    ref="dialog"
    class="editor-dialog"
    :aria-labelledby="fieldId('editor-title')"
    @cancel.prevent="close"
    @click="backdrop"
  >
    <header class="dialog-header">
      <div>
        <button v-if="parentName" class="text-button editor-back" type="button" :disabled="saving" @click="close">
          <app-icon name="chevron" :size="14" class="editor-back-arrow" />{{ parentName }}に戻る
        </button>
        <span v-else class="eyebrow">アカウント情報</span>
        <h2 :id="fieldId('editor-title')">
          {{ duplicateSourceName ? '複製して追加' : addingWeb ? 'Web利用を追加' : account ? '登録情報を編集' : form.is_app_only ? 'アプリを追加' : 'アカウントを追加' }}
        </h2>
      </div>
      <button
        class="icon-button"
        :disabled="saving"
        aria-label="編集画面を閉じる"
        @click="close"
      >
        <app-icon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="editor-content">
        <p v-if="duplicateSourceName" class="editor-intro">複製元　{{ duplicateSourceName }}</p>
        <p v-else class="editor-intro">
          登録先の情報と、パスワードを探すための場所を記録します。
        </p>
        <fieldset :disabled="saving">
          <legend>基本情報</legend>
          <p v-if="form.is_app_only" class="field-note editor-app-destination">保存先　アプリのみ</p>
          <span v-if="appStoreIconUrl" class="service-avatar editor-store-artwork" aria-hidden="true">
            <store-artwork :src="appStoreIconUrl">{{ form.service_name.slice(0, 1) }}</store-artwork>
          </span>
          <div class="form-grid">
            <div class="form-grid editor-identity-grid field-wide">
              <label class="field" :for="fieldId('service-name')">
                <span>サービス名 <span class="required-label">必須</span></span>
                <input
                  :id="fieldId('service-name')"
                  v-model="form.service_name"
                  placeholder="例：Notion"
                  maxlength="200"
                  required
                  autofocus
                />
              </label>
              <label v-if="!form.is_app_only" class="field" :for="fieldId('login-url')">
                <span>{{ addingWeb ? '同じアカウントで使うWebログインURL（必須）' : 'ログインURL' }}</span>
                <input
                  :id="fieldId('login-url')"
                  v-model.trim="form.login_url"
                  type="url"
                  :required="addingWeb"
                  placeholder="https://example.com/login"
                  maxlength="2048"
                />
              </label>
              <p v-if="addingWeb" class="field-wide field-note">必要に応じて保管場所などを変更し、保存すると「Web＋アプリ」としてアカウント一覧へ移動します。</p>
              <label v-if="!form.is_app_only && !addingWeb" class="field-wide mobile-app-checkbox">
                <input v-model="form.has_mobile_app" type="checkbox" />
                <span>スマホアプリで利用できる</span>
              </label>
              <label v-if="form.has_mobile_app" class="field" :class="{ 'field-wide': !form.is_app_only }" :for="fieldId('account-app-store-url')">
                <span>App StoreのURL（iPhoneのみ）</span>
                <input
                  :id="fieldId('account-app-store-url')"
                  v-model.trim="form.app_store_url"
                  type="url"
                  placeholder="https://apps.apple.com/jp/app/…"
                  maxlength="2048"
                />
              </label>
              <button v-if="form.is_app_only && account?.is_app_only" class="button button-secondary" type="button"
                @click="form.is_app_only = false">Web利用を追加</button>
              <button v-else-if="form.is_app_only && account" class="button button-secondary" type="button"
                @click="form.is_app_only = false; form.has_mobile_app = account.has_mobile_app">アカウント一覧に戻す</button>
              <button v-if="(account || duplicateSourceName) && form.has_mobile_app" type="button" class="button button-secondary"
                :class="{ 'field-wide': !form.is_app_only || !account }" @click="storePickerOpen = true">
                App Storeでアイコンを探す
              </button>
              <small v-if="form.has_mobile_app" class="field-note field-wide editor-app-hint">iPhoneの一覧に「App Storeで見る」を表示します。インストール済みなら、App Storeで「開く」を押せます。</small>
            </div>
            <button v-if="account && !account.is_app_only && !form.is_app_only && !form.login_url"
              type="button" class="button button-secondary field-wide"
              @click="form.is_app_only = true; form.has_mobile_app = true">「アプリのみ」で管理する</button>
            <label class="field" :for="fieldId('account-login-id')"
              ><span>ログインID</span
              ><input
                :id="fieldId('account-login-id')"
                v-model="form.login_id"
                placeholder="ユーザー名やメールアドレス"
                maxlength="500"
                autocomplete="off"
            /></label>
            <label class="field" :for="fieldId('uses-social-login')">
              <span>ソーシャルログインの利用</span>
              <select :id="fieldId('uses-social-login')" v-model="form.uses_social_login">
                <option :value="null">未確認</option>
                <option :value="true">あり</option>
                <option :value="false">なし</option>
              </select>
            </label>
            <template v-if="form.uses_social_login">
              <label v-for="(field, index) in socialLoginFields" :key="field.key" class="field" :for="fieldId(field.key)">
                <span>{{ field.label }}</span>
                <select :id="fieldId(field.key)" v-model="form[field.key]" :required="index === 0">
                  <option :value="null" :disabled="index === 0">
                    {{ index === 0 ? '登録済みのアカウントを選択' : '選択しない' }}
                  </option>
                  <option
                    v-for="item in field.accounts"
                    :key="item.id"
                    :value="item.id"
                    :disabled="item.id === field.otherId || !socialAccounts.includes(item)"
                  >{{ item.service_name }}</option>
                </select>
              </label>
              <div class="field field-wide social-account-add">
                <label :for="fieldId('new-social-account-provider')">新しいログイン用アカウント</label>
                <div class="social-account-add-controls">
                  <select :id="fieldId('new-social-account-provider')" v-model="newSocialProvider">
                    <option value="">サービスを選択</option>
                    <option v-for="provider in socialProviders" :key="provider.name" :value="provider.name">{{ provider.name }}</option>
                  </select>
                  <button class="button button-secondary" type="button" :disabled="!newSocialProvider || saving" @click="addSocialAccount">
                    アカウントを追加
                  </button>
                </div>
                <small class="field-note">選んだサービスの登録画面を開きます。保存すると、この画面の選択肢に追加されます。</small>
              </div>
            </template>
            <label v-if="form.has_mobile_app || form.registered_phone_number" class="field field-wide" :for="fieldId('registered-phone')">
              <span>登録電話番号</span>
              <select :id="fieldId('registered-phone')" v-model="registeredPhoneSelection">
                <option value="">未登録</option>
                <option v-if="registeredPhoneSelection === 'saved'" value="saved">
                  {{ form.registered_phone_carrier }} · {{ form.registered_phone_number }}（保存済み）
                </option>
                <option v-for="line in phoneLines" :key="line.id" :value="line.id">
                  {{ line.carrier }} · {{ line.phone_number }}
                </option>
              </select>
              <small v-if="!phoneLines.length" class="factor-detail-help">
                先にワークスペースの「電話番号」で携帯会社と番号を登録してください。
              </small>
            </label>
          </div>
        </fieldset>
        <details v-if="showSocialLoginServices" class="editor-social-services" :open="socialLoginServicesOpen">
          <summary @click.prevent="toggleSocialLoginServices">
            このアカウントでログインするサービス
            <span class="editor-social-count">{{ socialLoginServices.length }}件</span>
          </summary>
          <ul v-if="socialLoginServices.length" class="editor-social-list">
            <li v-for="service in socialLoginServices" :key="service.id">
              <button type="button" :disabled="saving" @click="$emit('open-related', service)">
                <span class="editor-social-initial" aria-hidden="true">{{ service.service_name.slice(0, 1).toUpperCase() }}</span>
                <span class="editor-social-name">{{ service.service_name }}</span>
                <span class="editor-social-access">{{ accessLabel(service) }}</span>
                <app-icon name="chevron" :size="16" />
              </button>
            </li>
          </ul>
          <p v-else class="editor-social-empty">このアカウントを使うサービスは台帳に登録されていません。</p>
        </details>
        <p v-if="socialLoginServicesError" class="form-error" role="status">{{ socialLoginServicesError }}</p>
        <fieldset :disabled="saving">
          <legend>保管先と認証</legend>
          <div class="form-grid storage-auth-grid">
            <label class="field" :for="fieldId('storage-location')"
              ><span>保管場所</span
              ><select :id="fieldId('storage-location')" v-model="form.storage_location">
                <option value="">未設定</option>
                <option
                  v-for="value in choices('storage_location')"
                  :key="value"
                  :disabled="!options.storage_location.includes(value)"
                >
                  {{ value }}
                </option>
              </select></label
            >
            <label class="field" :for="fieldId('two-factor')"
              ><span>2段階認証</span
              ><select :id="fieldId('two-factor')" v-model="form.two_factor">
                <option value="">未設定・未確認</option>
                <option
                  v-for="value in choices('two_factor')"
                  :key="value"
                  :disabled="!options.two_factor.includes(value)"
                >
                  {{ value }}
                </option>
              </select></label
            >
            <label class="field" :for="fieldId('passkey-location')">
              <span>パスキーの保管先</span>
              <select :id="fieldId('passkey-location')" v-model="form.passkey_location">
                <option value="">未登録</option>
                <option v-for="value in choices('passkey_location')" :key="value">{{ value }}</option>
              </select>
            </label>
            <label
              v-if="form.two_factor === 'SMS'"
              class="field"
              :for="fieldId('two-factor-phone')"
            >
              <span>SMSを受け取る電話番号</span>
              <select
                :id="fieldId('two-factor-phone')"
                class="two-factor-phone-select"
                v-model="twoFactorPhoneLineId"
                :required="!savedSmsLabel"
              >
                <option value="">{{ savedSmsLabel || '番号を選択' }}</option>
                <option
                  v-for="line in phoneLines"
                  :key="line.id"
                  :value="line.id"
                >
                  {{ line.phone_number }} · {{ line.carrier }}
                </option>
              </select>
              <small v-if="!phoneLines.length" class="factor-detail-help">
                先にワークスペースの「電話番号」で携帯会社と番号を登録してください。
              </small>
            </label>
            <label v-if="form.two_factor === emailTwoFactorMethod" class="field" :for="fieldId('two-factor-email')">
              <span>認証メールの受け取り先</span>
              <input
                :id="fieldId('two-factor-email')"
                v-model.trim="twoFactorEmail"
                type="email"
                autocomplete="off"
                autocapitalize="none"
                :maxlength="twoFactorEmailMaxLength"
                placeholder="you@example.com"
                :required="initialTwoFactor !== emailTwoFactorMethod"
              />
            </label>
            <template v-if="form.two_factor === '認証アプリ'">
              <label class="field" :for="fieldId('authenticator-app')">
                <span>認証アプリ</span>
                <select :id="fieldId('authenticator-app')" v-model="authenticatorChoice">
                  <option value="">アプリを選択してください</option>
                  <option v-for="app in authenticatorApps" :key="app" :value="app">{{ app }}</option>
                  <option value="other">その他（手入力）</option>
                </select>
              </label>
              <label
                v-if="authenticatorChoice === 'other'"
                class="field field-wide"
                :for="fieldId('authenticator-app-other')"
              >
                <span>アプリ名</span>
                <input
                  :id="fieldId('authenticator-app-other')"
                  v-model.trim="customAuthenticator"
                  maxlength="70"
                  placeholder="使用している認証アプリ"
                  required
                />
              </label>
            </template>
          </div>
          <p class="field-note">
            <app-icon
              name="lock"
              :size="14"
            />パスワード・認証コード・リカバリーコードは入力しないでください。
          </p>
        </fieldset>
        <fieldset :disabled="saving">
          <legend>分類と点検</legend>
          <div class="form-grid">
            <label class="field" :for="fieldId('account-category')">
              <span :id="fieldId('account-category-label')">カテゴリ</span>
              <select
                :id="fieldId('account-category')"
                v-model="selectedCategory"
                :aria-labelledby="fieldId('account-category-label')"
                :aria-describedby="suggestedCategory ? fieldId('account-category-suggestion') : null"
              >
                <option value="">未分類</option>
                <option v-for="value in choices('category')" :key="value">
                  {{ value }}
                </option>
              </select>
              <small v-if="suggestedCategory" :id="fieldId('account-category-suggestion')">
                自動入力の候補：{{ suggestedCategory }}
              </small>
            </label>
            <label v-if="showStatusField" class="field" :for="fieldId('account-status')"
              ><span>状態</span
              ><select :id="fieldId('account-status')" v-model="form.status">
                <option value="">未設定</option>
                <option v-for="value in choices('status')" :key="value">
                  {{ value }}
                </option>
              </select></label
            >
            <label class="field" :for="fieldId('reviewed-date')"
              ><span>パス更新日</span
              ><input
                :id="fieldId('reviewed-date')"
                v-model="form.last_reviewed_on"
                type="date"
                :max="today"
            /></label>
          </div>
        </fieldset>
        <fieldset :disabled="saving">
          <legend>用途</legend>
          <div class="form-grid">
            <label v-if="form.is_app_only" class="field" :for="fieldId('account-purpose-type')">
              <span>用途種別</span>
              <input :id="fieldId('account-purpose-type')" :value="selectedPurposeType" readonly />
            </label>
            <label v-else class="field" :for="fieldId('account-purpose-type')">
              <span :id="fieldId('account-purpose-type-label')">用途種別</span>
              <select
                :id="fieldId('account-purpose-type')"
                v-model="selectedPurposeType"
                :aria-labelledby="fieldId('account-purpose-type-label')"
                :aria-describedby="suggestedPurposeType ? 'account-purpose-suggestion' : null"
              >
                <option value="">未設定</option>
                <option v-for="value in purposeTypeChoices" :key="value">{{ value }}</option>
              </select>
              <small v-if="suggestedPurposeType" :id="fieldId('account-purpose-suggestion')">
                自動入力の候補：{{ suggestedPurposeType }}
              </small>
            </label>
            <label v-if="selectedPurposeType" class="field field-wide" :for="fieldId('account-purpose-description')">
              <span>用途の説明</span>
              <textarea
                :id="fieldId('account-purpose-description')"
                class="purpose-description-input"
                v-model="form.purpose_description"
                rows="1"
                placeholder="例：仕事の連絡と共有カレンダーの管理"
                maxlength="5000"
              ></textarea>
            </label>
          </div>
        </fieldset>
        <fieldset :disabled="saving">
          <details class="editor-notes">
            <summary :id="fieldId('account-notes-label')">メモ</summary>
            <div class="field">
              <textarea
                :id="fieldId('account-notes')"
                v-model="form.notes"
                :aria-labelledby="fieldId('account-notes-label')"
                rows="3"
                placeholder="利用時の補足や見直すときのメモ。パスワードは書かないでください。"
                maxlength="5000"
              ></textarea>
            </div>
          </details>
        </fieldset>
        <div class="editor-review">
          <span>現在の点検状況</span
          ><span class="badge" :class="'badge-' + review.tone">{{
            review.label || 'サービス名を入力してください'
          }}</span>
        </div>
        <p v-if="account" class="field-note">
          情報の更新日：{{
            displayDate(account.updated_at)
          }}（保存時に更新されます）
        </p>
        <p v-if="validation || error" class="form-error" role="alert">
          {{ validation || error }}
        </p>
      </div>
      <footer class="dialog-footer">
        <button
          class="button button-secondary"
          type="button"
          :disabled="saving"
          @click="close"
        >
          キャンセル</button
        ><button class="button button-primary" type="submit" :disabled="saving">
          {{
            saving
              ? '保存しています…'
              : duplicateSourceName
                ? '複製して追加'
              : addingWeb
                ? '保存してアカウント一覧へ移動'
              : account && form.is_app_only && !account.is_app_only
                ? '保存して「アプリのみ」へ移動'
              : account
                ? '変更を保存'
                : form.is_app_only ? 'アプリを追加' : 'アカウントを追加'
          }}
        </button>
      </footer>
    </form>
  </dialog>
  <site-picker
    v-if="storePickerOpen"
    app-only
    icon-only
    :initial-query="form.service_name"
    :initial-store-url="form.app_store_url"
    @close="storePickerOpen = false"
    @select="selectStoreArtwork"
  />
</template>
<script>
import { useId } from 'vue';
import AppIcon from './AppIcon.vue';
import StoreArtwork from './StoreArtwork.vue';
import SitePicker from './SitePicker.vue';
import { parseAppStoreUrl } from '../utils/app-store-url.js';
import {
  appOnlyPurposeType,
  blankAccount,
  isSocialLoginAccount,
  safeUrl,
  socialLoginAccountIds,
  todayString,
  choicesFor,
  reviewStatus,
  validateAccount,
  displayDate,
} from '../utils/ledger.js';
import {
  emailTwoFactorMethod,
  parseTwoFactor,
  twoFactorEmailMaxLength,
  twoFactorMaxLength,
} from '../utils/two-factor.js';

const authenticatorApps = [
  'Google Authenticator',
  'Microsoft Authenticator',
  'Authy',
  '1Password',
  'iCloudパスワード',
  'Bitwarden',
];

const socialLoginServicesFallback = new Map();

function socialLoginServicesInitiallyOpen(key) {
  if (!key) return true;
  if (socialLoginServicesFallback.has(key)) return socialLoginServicesFallback.get(key);
  try {
    return localStorage.getItem(key) !== 'collapsed';
  } catch {
    return true;
  }
}

export default {
  components: { AppIcon, StoreArtwork, SitePicker },
  props: {
    account: Object,
    accounts: { type: Array, required: true },
    initialValues: Object,
    duplicateSourceName: String,
    parentName: String,
    readSocialServicesOpen: Function,
    writeSocialServicesOpen: Function,
    suggestClassification: { type: Function, required: true },
    options: { type: Object, required: true },
    phoneLines: { type: Array, default: () => [] },
    saving: Boolean,
    error: String,
  },
  emits: ['close', 'save', 'open-related', 'create-social-account'],
  setup() {
    const prefix = useId();
    return { fieldId: (name) => `${prefix}-${name}` };
  },
  data() {
    const socialLoginServicesKey = this.account?.id
      ? `account-manager.social-login-services.${this.account.id}` : null;
    const { appStoreGenre, ...initialFields } = this.initialValues ?? {};
    const initialTwoFactor = this.account?.two_factor ?? this.initialValues?.two_factor ?? '';
    const parsed = parseTwoFactor(initialTwoFactor);
    const matchingLine = this.phoneLines.find(
      (line) =>
        line.carrier === parsed.carrier &&
        line.phone_number === parsed.phoneNumber,
    );
    const knownApp = authenticatorApps.includes(parsed.appName);
    return {
      socialLoginServicesKey,
      socialLoginServicesOpen: socialLoginServicesInitiallyOpen(socialLoginServicesKey),
      socialLoginServicesRevision: 0,
      socialLoginServicesError: '',
      newSocialProvider: '',
      socialProviders,
      appStoreGenre,
      storePickerOpen: false,
      iconAppId: parseAppStoreUrl((this.initialValues ?? this.account)?.app_store_url)?.id,
      form: {
        ...blankAccount(),
        ...(this.account ?? {}),
        ...initialFields,
        last_reviewed_on: this.account?.last_reviewed_on ?? '',
        two_factor: parsed.method,
      },
      // 入力欄を再表示するときは true にする。保存済みの状態は form に引き継ぐ。
      showStatusField: false,
      categorySelected: !!this.duplicateSourceName,
      purposeTypeSelected: !!this.duplicateSourceName,
      authenticatorApps,
      emailTwoFactorMethod,
      twoFactorEmailMaxLength,
      twoFactorEmail: parsed.email ?? '',
      twoFactorPhoneLineId: matchingLine?.id ?? '',
      initialTwoFactor,
      savedSmsLabel: initialTwoFactor && parsed.method === 'SMS' && !matchingLine
        ? (parsed.phoneNumber ? [parsed.carrier, parsed.phoneNumber].join(' · ') : '番号未登録（現在の設定）')
        : '',
      authenticatorChoice: knownApp ? parsed.appName : parsed.appName ? 'other' : '',
      customAuthenticator: knownApp ? '' : parsed.appName ?? '',
      validation: '',
      today: todayString(),
    };
  },
  computed: {
    appStoreIconUrl() {
      const current = parseAppStoreUrl(this.form.app_store_url);
      return current && this.iconAppId === current.id ? this.form.app_store_icon_url : '';
    },
    addingWeb() {
      return this.account?.is_app_only && !this.form.is_app_only;
    },
    registeredPhoneSelection: {
      get() {
        if (!this.form.registered_phone_number) return '';
        const line = this.phoneLines.find((item) =>
          item.carrier === this.form.registered_phone_carrier &&
          item.phone_number === this.form.registered_phone_number);
        return line?.id ?? 'saved';
      },
      set(id) {
        if (id === 'saved') return;
        const line = this.phoneLines.find((item) => item.id === id);
        this.form.registered_phone_carrier = line?.carrier ?? '';
        this.form.registered_phone_number = line?.phone_number ?? '';
      },
    },
    socialLoginServices() {
      if (!this.account?.id) return [];
      return this.accounts
        .filter((item) => socialLoginAccountIds(item).includes(this.account.id))
        .sort((a, b) => a.service_name.localeCompare(b.service_name, 'ja'));
    },
    showSocialLoginServices() {
      return this.account && (this.socialLoginServices.length > 0 || isSocialLoginAccount(this.account));
    },
    socialAccounts() {
      return this.accounts
        .filter((item) => item.id !== this.account?.id && isSocialLoginAccount(item))
        .sort((a, b) => a.service_name.localeCompare(b.service_name, 'ja'));
    },
    socialLoginFields() {
      const first = 'social_login_account_id';
      const second = 'second_social_login_account_id';
      return [
        { key: first, label: 'ログインに使うアカウント（1つ目）', otherId: this.form[second] },
        { key: second, label: 'ログインに使うアカウント（2つ目・任意）', otherId: this.form[first] },
      ].map((field) => {
        const savedId = this.account?.[field.key] ?? this.initialValues?.[field.key];
        const saved = this.accounts.find((item) => item.id === savedId);
        const accounts = saved && !this.socialAccounts.includes(saved)
          ? [saved, ...this.socialAccounts] : this.socialAccounts;
        return { ...field, accounts };
      });
    },
    suggestedCategory() {
      if (this.account?.category || this.categorySelected) return '';
      return this.classificationSuggestion.category;
    },
    selectedCategory: {
      get() {
        return this.suggestedCategory || this.form.category || '';
      },
      set(category) {
        this.categorySelected = true;
        this.form.category = category;
      },
    },
    suggestedPurposeType() {
      if (this.form.is_app_only || (this.account && !this.addingWeb) ||
          this.editablePurposeType || this.purposeTypeSelected) return '';
      return this.classificationSuggestion.purposeType;
    },
    editablePurposeType() {
      if (this.addingWeb && !this.purposeTypeSelected && this.form.purpose_type === appOnlyPurposeType)
        return '';
      return this.form.purpose_type;
    },
    purposeTypeChoices() {
      return choicesFor('purpose_type', this.options, this.editablePurposeType);
    },
    classificationSuggestion() {
      const initialId = parseAppStoreUrl(this.initialValues?.app_store_url)?.id;
      const currentId = parseAppStoreUrl(this.form.app_store_url)?.id;
      return this.suggestClassification(this.form, this.accounts, this.options, {
        genre: initialId && initialId === currentId ? this.appStoreGenre : '',
        useDefaults: !this.account || this.addingWeb,
      });
    },
    selectedPurposeType: {
      get() {
        if (this.form.is_app_only) return appOnlyPurposeType;
        return this.suggestedPurposeType || this.editablePurposeType;
      },
      set(purposeType) {
        this.purposeTypeSelected = true;
        this.form.purpose_type = purposeType;
      },
    },
    review() {
      return reviewStatus(this.form, this.today);
    },
  },
  mounted() {
    this.$refs.dialog.showModal();
    if (this.showSocialLoginServices && this.readSocialServicesOpen) this.syncSocialLoginServices();
  },
  beforeUnmount() {
    this.socialLoginServicesRevision++;
    this.$refs.dialog?.close();
  },
  methods: {
      addSocialAccount() {
        const provider = socialProviders.find((item) => item.name === this.newSocialProvider);
        if (!provider) return;
        this.$emit('create-social-account', provider);
        this.newSocialProvider = '';
      },
    displayDate,
    async syncSocialLoginServices() {
      const revision = this.socialLoginServicesRevision;
      try {
        const open = await this.readSocialServicesOpen(this.account.id);
        if (revision !== this.socialLoginServicesRevision) return;
        if (open !== null) this.rememberSocialLoginServices(open);
        else if (!this.socialLoginServicesOpen)
          await this.writeSocialServicesOpen(this.account.id, false, true);
      } catch {
        if (revision === this.socialLoginServicesRevision)
          this.socialLoginServicesError = '開閉状態を同期できませんでした。';
      }
    },
    async toggleSocialLoginServices() {
      const revision = ++this.socialLoginServicesRevision;
      const open = !this.socialLoginServicesOpen;
      this.rememberSocialLoginServices(open);
      this.socialLoginServicesError = '';
      try {
        await this.writeSocialServicesOpen?.(this.account.id, open);
      } catch {
        if (revision === this.socialLoginServicesRevision)
          this.socialLoginServicesError = '開閉状態を同期できませんでした。';
      }
    },
    rememberSocialLoginServices(open) {
      this.socialLoginServicesOpen = open;
      const key = this.socialLoginServicesKey;
      if (!key) return;
      try {
        if (open) localStorage.removeItem(key);
        else localStorage.setItem(key, 'collapsed');
        socialLoginServicesFallback.delete(key);
      } catch {
        socialLoginServicesFallback.set(key, open);
      }
    },
    accessLabel(service) {
      if (service.is_app_only) return 'アプリのみ';
      if (safeUrl(service.login_url)) return service.has_mobile_app ? 'Web＋アプリ' : 'Web';
      return service.has_mobile_app ? 'スマホアプリ対応' : '';
    },
    choices(key) {
      return choicesFor(key, this.options, this.form[key]);
    },
    close() {
      if (!this.saving) this.$emit('close');
    },
    backdrop(event) {
      if (event.target === this.$refs.dialog) {
        const bounds = this.$refs.dialog.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          this.close();
      }
    },
    selectStoreArtwork(listing) {
      this.form.app_store_url = listing.appStoreUrl;
      this.form.app_store_icon_url = listing.iconUrl;
      this.iconAppId = listing.appStoreId;
      this.storePickerOpen = false;
    },
    submit() {
      if (this.saving) return;
      this.validation = validateAccount(this.form, this.today, this.account);
      const value = {
        ...this.form,
        app_store_icon_url: this.appStoreIconUrl,
        category: this.selectedCategory,
        purpose_type: this.selectedPurposeType,
      };
      if (!this.validation && value.two_factor === 'SMS') {
        const line = this.phoneLines.find(
          (item) => item.id === this.twoFactorPhoneLineId,
        );
        if (!line && this.savedSmsLabel) value.two_factor = this.initialTwoFactor;
        else if (!line) this.validation = 'SMSを受け取る電話番号を選択してください。';
        else value.two_factor = `SMS::${line.carrier}::${line.phone_number}`;
      }
      if (!this.validation && value.two_factor === emailTwoFactorMethod &&
          (this.twoFactorEmail || this.initialTwoFactor !== emailTwoFactorMethod)) {
        const email = this.twoFactorEmail.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          this.validation = '認証メールの受け取り先を確認してください。';
        else if (email.length > twoFactorEmailMaxLength)
          this.validation = `認証メールの受け取り先は${twoFactorEmailMaxLength}文字以内で入力してください。`;
        else value.two_factor = `${emailTwoFactorMethod}::${email}`;
      }
      if (!this.validation && value.two_factor === '認証アプリ' &&
          (this.authenticatorChoice || this.initialTwoFactor !== '認証アプリ')) {
        const appName =
          this.authenticatorChoice === 'other'
            ? this.customAuthenticator.trim()
            : this.authenticatorChoice;
        if (!appName) this.validation = '使用している認証アプリを選択してください。';
        else value.two_factor = `認証アプリ::${appName}`;
      }
      if (!this.validation && value.two_factor.length > twoFactorMaxLength)
        this.validation =
          '2段階認証の詳細が長すぎます。会社名またはアプリ名を短くしてください。';
      if (!this.validation) this.$emit('save', value);
    },
  },
};

const socialProviders = [
  { name: 'LINE', url: 'https://access.line.me/' },
  { name: 'Apple', url: 'https://account.apple.com/' },
  { name: 'Yahoo! JAPAN', url: 'https://login.yahoo.co.jp/' },
  { name: 'Facebook', url: 'https://www.facebook.com/' },
  { name: 'X', url: 'https://x.com/' },
  { name: 'Google', url: 'https://accounts.google.com/' },
];
</script>
