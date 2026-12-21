<template>
  <section class="settings-page" aria-labelledby="settings-title">
    <header class="page-heading">
      <div>
        <div class="eyebrow">マイワークスペース</div>
        <h1 id="settings-title">設定<span class="heading-dot"></span></h1>
        <p class="page-description">自分の使い方に合わせて、台帳を整える。</p>
      </div>
      <button
        class="button button-primary"
        :disabled="saving || loading || !!loadError || !dirty"
        @click="save"
      >
        <app-icon name="check" :size="18" />{{
          saving ? '保存しています…' : '変更を保存'
        }}
      </button>
    </header>
    <div class="settings-profile">
      <span class="summary-icon mint"
        ><app-icon name="shield" :size="24"
      /></span>
      <div>
        <h2>あなたのワークスペース</h2>
        <p>{{ email }}</p>
      </div>
      <span class="badge badge-success">{{
        isDemo ? 'サンプルモード' : '個人用'
      }}</span>
    </div>
    <div v-if="loading" class="loading-state" role="status">
      <span class="spinner"></span>設定を読み込んでいます…
    </div>
    <div v-else-if="loadError" class="settings-panel error-state" role="alert">
      <p>{{ loadError }}</p>
      <button class="button button-secondary" @click="$emit('retry')">
        もう一度読み込む
      </button>
    </div>
    <template v-else>
      <section class="settings-panel">
        <div class="settings-panel-title">
          <h2>選択肢の管理</h2>
          <span v-if="dirty" class="unsaved-label">未保存の変更があります</span>
        </div>
        <p class="subtle">
          1行に1つずつ入力してください。空行と重複は保存時に取り除きます。
        </p>
        <p class="settings-help">
          削除した選択肢は一覧の絞り込みから外れます。登録済みの値を変える場合は、各アカウントの編集画面で変更してください。
        </p>
        <div class="options-grid">
          <label
            v-for="field in optionFields"
            :key="field.key"
            class="option-field"
            :for="'options-' + field.key"
            ><span>{{ field.label }}</span
            ><small>{{ field.description }}</small
            ><textarea
              :id="'options-' + field.key"
              v-model="draft[field.key]"
              :disabled="saving"
              rows="7"
              :aria-describedby="'options-help-' + field.key"
            ></textarea
            ><small :id="'options-help-' + field.key"
              >{{ splitOptions(draft[field.key]).length }} 個の選択肢</small
            ></label
          >
        </div>
        <p v-if="validation || saveError" class="form-error" role="alert">
          {{ validation || saveError }}
        </p>
        <div class="settings-bottom">
          <button class="text-button" :disabled="saving" @click="resetDefaults">
            初期の選択肢に戻す</button
          ><span>変更後は「変更を保存」を押してください。</span>
        </div>
      </section>
      <section class="settings-panel">
        <h2>ソーシャルログイン用アカウント</h2>
        <p class="subtle">各登録画面でソーシャルログイン用としてチェックしたアカウントだけを表示します。</p>
        <p v-if="!registeredSocialAccounts.length" class="settings-help">まだありません。各アカウントの登録・編集画面でチェックを入れてください。</p>
        <div v-else class="social-account-settings-groups">
          <section v-if="webSocialAccounts.length" class="social-account-settings-group" aria-label="Webアカウント">
            <h3>Web <span>{{ webSocialAccounts.length }}件</span></h3>
            <div class="social-account-settings-list">
              <article v-for="account in webSocialAccounts" :key="account.id" class="social-account-settings-item">
                <span class="social-account-settings-avatar" aria-hidden="true">
                  <store-artwork :src="account.app_store_icon_url || appStoreIcons.get(account.app_store_url)"><website-artwork :url="account.login_url">{{ account.service_name.slice(0, 1).toUpperCase() }}</website-artwork></store-artwork>
                </span>
                <div class="social-account-settings-copy">
                  <strong>{{ account.service_name }}</strong>
                </div>
                <span class="social-account-settings-kind">Web</span>
              </article>
            </div>
          </section>
          <section v-if="appSocialAccounts.length" class="social-account-settings-group" aria-label="アプリのみ">
            <h3>アプリのみ <span>{{ appSocialAccounts.length }}件</span></h3>
            <div class="social-account-settings-list">
              <article v-for="account in appSocialAccounts" :key="account.id" class="social-account-settings-item">
                <span class="social-account-settings-avatar" aria-hidden="true">
                  <store-artwork :src="account.app_store_icon_url || appStoreIcons.get(account.app_store_url)"><website-artwork :url="account.login_url">{{ account.service_name.slice(0, 1).toUpperCase() }}</website-artwork></store-artwork>
                </span>
                <div class="social-account-settings-copy">
                  <strong>{{ account.service_name }}</strong>
                </div>
                <span class="social-account-settings-kind app">アプリ</span>
              </article>
            </div>
          </section>
        </div>
      </section>
      <section class="settings-panel">
        <h2>ログインパスワード</h2>
        <p class="subtle">
          このアプリにログインするためのパスワードを変更します。台帳に登録した各サービスのパスワードには影響しません。
        </p>
        <p v-if="isDemo" class="settings-help">
          サンプルモードではパスワードを変更できません。ログイン後にご利用ください。
        </p>
        <form v-else class="password-change-form" @submit.prevent="changePassword">
          <label class="option-field" for="current-login-password">
            <span>現在のパスワード</span>
            <small>本人確認のため入力してください。</small>
            <input
              id="current-login-password"
              v-model="currentPassword"
              type="password"
              autocomplete="current-password"
              required
              :disabled="passwordSaving"
            />
          </label>
          <label class="option-field" for="new-login-password">
            <span>新しいパスワード</span>
            <small>8文字以上で入力してください。</small>
            <input
              id="new-login-password"
              v-model="newPassword"
              type="password"
              autocomplete="new-password"
              minlength="8"
              required
              :disabled="passwordSaving"
            />
          </label>
          <label class="option-field" for="confirm-login-password">
            <span>新しいパスワード（確認）</span>
            <small>確認のため、もう一度入力してください。</small>
            <input
              id="confirm-login-password"
              v-model="confirmPassword"
              type="password"
              autocomplete="new-password"
              minlength="8"
              required
              :disabled="passwordSaving"
            />
          </label>
          <p v-if="passwordError || passwordValidation" class="form-error" role="alert">
            {{ passwordError || passwordValidation }}
          </p>
          <button class="button button-primary" type="submit" :disabled="passwordSaving">
            {{ passwordSaving ? '変更しています…' : 'パスワードを変更' }}
          </button>
        </form>
      </section>
      <mfa-settings v-if="active" :is-demo="isDemo" />
      <section class="settings-panel review-guide">
        <span class="summary-icon sand"
          ><app-icon name="clock" :size="22"
        /></span>
        <div>
          <h2>点検状況の判定について</h2>
          <p>パス更新日を基準に判定します。</p>
          <ol>
            <li>パス更新日が空欄 → 未点検</li>
            <li>パス更新日から90日超 → 90日超未点検</li>
            <li>パス更新日から90日以内 → OK</li>
          </ol>
          <p>「見直しが必要」のカードには「未点検」と「90日超未点検」の件数を表示します。</p>
          <p class="subtle">
            一覧の「✓」でパス更新日を今日に設定できます。
          </p>
          <h3>設定の確認</h3>
          <p>次の2項目を点検状況と独立して集計します。</p>
          <ul>
            <li>2段階認証が「なし」 → 2FAなし</li>
            <li>パスワードの保管場所が空欄 → 保管場所未設定</li>
          </ul>
          <p>点検状況が「OK」のアカウントも、該当する場合は設定の確認に表示されます。</p>
          <p class="subtle">件数は選択中の保管場所・利用方法に応じて集計します。各件数を押すと該当するアカウントに絞り込めます。</p>
        </div>
      </section>
    </template>
  </section>
</template>
<script>
import AppIcon from '../components/AppIcon.vue';
import MfaSettings from '../components/MfaSettings.vue';
import StoreArtwork from '../components/StoreArtwork.vue';
import WebsiteArtwork from '../components/WebsiteArtwork.vue';
import { lookupAppStoreIcons } from '../services/app-store.js';
import { optionFields, freshOptions } from '../config/options.js';
export default {
  components: { AppIcon, MfaSettings, StoreArtwork, WebsiteArtwork },
  props: {
    options: { type: Object, required: true },
    accounts: Array,
    active: Boolean,
    loading: Boolean,
    saving: Boolean,
    loadError: String,
    saveError: String,
    email: String,
    isDemo: Boolean,
    passwordSaving: Boolean,
    passwordError: String,
    passwordChanged: Number,
  },
  emits: ['save', 'retry', 'change-password'],
  data() {
    return {
      optionFields,
      draft: this.toDraft(this.options, this.accounts),
      validation: '',
      newPassword: '',
      confirmPassword: '',
      passwordValidation: '',
      currentPassword: '',
      appStoreIcons: new Map(),
    };
  },
  computed: {
    registeredSocialAccounts() {
      const ids = new Set(this.options.social_login_account_ids ?? []);
      return (this.accounts ?? []).filter((account) => ids.has(account.id))
        .sort((a, b) => a.service_name.localeCompare(b.service_name, 'ja'));
    },
    webSocialAccounts() { return this.registeredSocialAccounts.filter((account) => !account.is_app_only); },
    appSocialAccounts() { return this.registeredSocialAccounts.filter((account) => account.is_app_only); },
    dirty() {
      return (
        JSON.stringify(this.draft) !==
        JSON.stringify(this.toDraft(this.options, this.accounts))
      );
    },
  },
  watch: {
    accounts: {
      immediate: true,
      async handler(accounts = []) {
        const urls = [...new Set(accounts.filter((account) => account.has_mobile_app && account.app_store_url && !account.app_store_icon_url).map((account) => account.app_store_url))]
          .filter((url) => !this.appStoreIcons.has(url));
        for (const url of urls) this.appStoreIcons.set(url, '');
        if (!urls.length) return;
        const icons = await lookupAppStoreIcons(urls);
        for (const [url, icon] of icons) this.appStoreIcons.set(url, icon);
      },
    },
    passwordChanged() {
      this.newPassword = '';
      this.confirmPassword = '';
      this.currentPassword = '';
      this.passwordValidation = '';
    },
    options: {
      deep: true,
      handler(value) {
        this.draft = this.toDraft(value, this.accounts);
        this.validation = '';
      },
    },
    accounts: { deep: true, handler() { this.draft = this.toDraft(this.options, this.accounts); } },
  },
  methods: {
    toDraft(options, accounts = []) {
      const result = Object.fromEntries(
        optionFields.map(({ key }) => [key, options[key].join('\n')]),
      );
      result.social_login_account_ids = Array.isArray(options.social_login_account_ids)
        ? [...options.social_login_account_ids]
        : accounts.filter((account) => /line|apple|yahoo|facebook|twitter|\bx\b|google|ライン|アップル|ヤフー|フェイスブック|グーグル/i.test(account.service_name)).map((account) => account.id);
      return result;
    },
    splitOptions(value) {
      return [
        ...new Set(
          value
            .split('\n')
            .map((item) => item.trim())
            .filter(Boolean),
        ),
      ];
    },
    resetDefaults() {
      this.draft = this.toDraft(freshOptions(), this.accounts);
      this.validation = '';
    },
    changePassword() {
      this.passwordValidation = '';
      if (this.passwordSaving) return;
      if (this.newPassword.length < 8) {
        this.passwordValidation = 'パスワードは8文字以上で入力してください。';
        return;
      }
      if (this.newPassword !== this.confirmPassword) {
        this.passwordValidation = '確認用のパスワードが一致しません。';
        return;
      }
      this.$emit('change-password', {
        currentPassword: this.currentPassword,
        password: this.newPassword,
      });
    },
    save() {
      if (this.saving) return;
      const result = Object.fromEntries(
        optionFields.map(({ key }) => [
          key,
          this.splitOptions(this.draft[key]),
        ]),
      );
      result.social_login_account_ids = [...new Set(this.draft.social_login_account_ids)];
      for (const { key, label } of optionFields) {
        if (!result[key].length) {
          this.validation = label + 'の選択肢を1つ以上入力してください。';
          return;
        }
        if (
          result[key].length > 50 ||
          result[key].some((value) => value.length > 100)
        ) {
          this.validation =
            label + 'は50項目以内、1項目100文字以内で入力してください。';
          return;
        }
      }
      this.validation = '';
      this.$emit('save', result);
    },
  },
};
</script>
