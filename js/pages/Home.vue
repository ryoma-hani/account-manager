<template>
  <section class="ledger-page" aria-labelledby="home-title">
    <header class="page-heading">
      <div>
        <div class="eyebrow">マイワークスペース</div>
        <h1 id="home-title">{{ appOnlyList ? 'アプリのみ' : 'アカウント一覧' }}<span class="heading-dot"></span></h1>
        <p class="page-description">
          {{ appOnlyList ? 'スマホのアプリだけで使うアカウントを管理します。' : '登録情報とパスワードの保管場所を、ひとつに。' }}
        </p>
      </div>
      <button
        class="button button-primary add-button"
        :disabled="loading || !!loadError || saving"
        @click="$emit('create')"
      >
        <app-icon name="plus" :size="18" />{{ appOnlyList ? 'アプリを追加' : 'アカウントを追加' }}
      </button>
    </header>

    <div class="summary-grid">
      <button
        class="summary-card"
        :class="{ selected: !hasFilters }"
        @click="resetFilters"
      >
        <span class="summary-icon mint"
          ><app-icon name="book" :size="22" /></span
        ><span class="summary-copy"
          ><span>登録アカウント</span
          ><strong
            >{{ unavailable ? '—' : accounts.length }}<small>件</small></strong
          ></span
        ><app-icon class="summary-arrow" name="chevron" :size="17" />
      </button>
      <button
        type="button"
        class="summary-card"
        :class="{ selected: !filters.review && !filters.notice && filters.storage !== null }"
        title="見直しと設定の確認の絞り込みを解除"
        @click="clearAttentionFilters"
      >
        <span class="summary-icon violet"
          ><app-icon name="lock" :size="22" /></span
        ><span class="summary-copy" aria-live="polite" aria-atomic="true">
          <span>{{ storageSummaryLabel }}</span>
          <strong
            >{{ unavailable ? '—' : storageAccounts.length }}<small>件</small></strong
          >
        </span><app-icon class="summary-arrow" name="chevron" :size="17" />
      </button>
      <button
        class="summary-card"
        :class="{ selected: filters.review === 'needed' }"
        @click="showStorageReviews"
      >
        <span class="summary-icon sand"
          ><app-icon name="shield" :size="22" /></span
        ><span class="summary-copy" aria-live="polite" aria-atomic="true"
          ><span>見直しが必要</span
          ><strong
            >{{ unavailable ? '—' : reviewCount }}<small>件</small></strong
          >
          <span class="summary-review-rule">未点検・90日超</span>
        </span>
      </button>
    </div>

    <section class="settings-check-panel" aria-label="設定の確認">
      <button
        type="button"
        class="settings-check-heading"
        :aria-expanded="settingsCheckOpen"
        aria-controls="settings-check-notices"
        @click="toggleSettingsCheck"
      >
        <span>設定の確認</span>
        <span class="settings-check-toggle">
          {{ settingsCheckOpen ? '閉じる' : '開く' }}
          <app-icon name="chevron" :size="14" />
        </span>
      </button>
      <div v-show="settingsCheckOpen" id="settings-check-notices" class="settings-check-notices">
        <button
          v-for="notice in settingNotices"
          :key="notice.key"
          type="button"
          class="settings-check-button"
          :class="{ 'has-notices': notice.count > 0 && !unavailable }"
          :aria-pressed="filters.notice === notice.key"
          :disabled="unavailable"
          @click="showSettingNotice(notice.key)"
        >
          <app-icon :name="notice.icon" :size="17" />
          <span>{{ notice.label }}</span>
          <strong>{{ unavailable ? '—' : notice.count }}<small>件</small></strong>
          <app-icon class="settings-check-arrow" name="chevron" :size="14" />
        </button>
      </div>
    </section>

    <section
      ref="ledgerPanel"
      class="ledger-panel"
      :class="{ 'mobile-card-layout': mobileLayout === 'cards' }"
      aria-label="登録アカウント"
    >
      <div class="panel-heading">
        <h2>
          {{ appOnlyList ? 'あなたのアプリ' : 'あなたのアカウント' }}<span class="count-pill">{{
            unavailable ? '—' : accounts.length
          }}</span>
        </h2>
        <span class="panel-date"
          ><app-icon name="clock" :size="14" />{{ displayDate(today) }}</span
        >
      </div>
      <div class="toolbar" :class="{ 'app-list-toolbar': appOnlyList }">
        <div class="search-field">
          <app-icon name="search" :size="18" /><input
            v-model="filters.search"
            aria-label="アカウントを検索"
            placeholder="サービス名、ID、URL、保管場所で検索"
          /><button
            v-if="filters.search"
            class="icon-button"
            aria-label="検索をクリア"
            @click="filters.search = ''"
          >
            <app-icon name="close" :size="16" /></button
          ><span v-else class="search-key" aria-hidden="true">検索</span>
        </div>
        <div class="toolbar-filter">
          <select v-model="filters.storage" aria-label="保管場所で絞り込み">
            <option :value="null">すべての保管場所</option>
            <option v-for="location in options.storage_location" :key="location" :value="location">
              {{ location }}
            </option>
            <option value="">保管場所未設定</option>
          </select>
          <span class="toolbar-filter-value" aria-hidden="true">{{
            filters.storage === null ? '保管場所' : storageSummaryLabel
          }}</span>
        </div>
        <div v-if="!appOnlyList" class="toolbar-filter">
          <select v-model="filters.access" aria-label="利用方法で絞り込み">
            <option value="">すべての利用方法</option>
            <option v-for="(label, value) in accessFilterLabels" :key="value" :value="value">
              {{ label }}
            </option>
          </select>
          <span class="toolbar-filter-value" aria-hidden="true">{{
            accessFilterLabels[filters.access] ?? '利用方法'
          }}</span>
        </div>
        <div v-if="!appOnlyList" class="toolbar-filter">
          <select v-model="filters.purpose" aria-label="用途種別で絞り込み">
            <option :value="null">すべての用途種別</option>
            <option v-for="purpose in options.purpose_type" :key="purpose" :value="purpose">
              {{ purpose }}
            </option>
            <option value="">用途種別未設定</option>
          </select>
          <span class="toolbar-filter-value" aria-hidden="true">{{
            filters.purpose === null ? '用途種別' : filters.purpose || '用途種別未設定'
          }}</span>
        </div>
      </div>
      <div class="category-row">
        <div class="category-tabs" aria-label="カテゴリで絞り込み">
          <button
            :class="{ active: !filters.category }"
            :aria-pressed="!filters.category"
            @click="filters.category = ''"
          >
            すべて<span>{{ scopedAccounts.length }}</span></button
          ><button
            v-for="category in options.category"
            :key="category"
            :class="{ active: filters.category === category }"
            :aria-pressed="filters.category === category"
            @click="filters.category = category"
          >
            {{ category }}<span>{{ categoryCount(category) }}</span>
          </button>
        </div>
      </div>
      <div v-if="loading" class="loading-state" role="status">
        <span class="spinner"></span>台帳を読み込んでいます…
      </div>
      <div v-else-if="loadError" class="empty-state error-state" role="alert">
        <span class="empty-icon"><app-icon name="alert" :size="28" /></span>
        <h3>台帳を読み込めませんでした</h3>
        <p>{{ loadError }}</p>
        <button class="button button-secondary" @click="$emit('retry')">
          <app-icon name="refresh" :size="17" />もう一度読み込む
        </button>
      </div>
      <template v-else>
        <div class="results-bar">
          <span>
            <strong>{{ visibleAccounts.length }}</strong> 件を表示
            <span v-if="activeNoticeLabel" class="active-notice-label">{{ activeNoticeLabel }}</span>
            <button
              v-if="hasFilters"
              class="text-button reset-filters"
              @click="resetFilters"
            >
              絞り込みを解除
            </button></span
          ><label class="sort-control"
            ><span>並び順</span
            ><select v-model="sort" aria-label="並び順">
              <option value="updated">更新が新しい順</option>
              <option value="name">サービス名順</option>
              <option value="review">要点検を優先</option>
            </select></label
          >
        </div>
        <div v-if="!accounts.length" class="empty-state">
          <span class="empty-icon"><app-icon name="book" :size="32" /></span>
          <h3>最初のアカウントを登録しましょう</h3>
          <p>
            よく使うサービスのIDや、パスワードの保管場所を<br />まとめておくと、探すのがぐっと楽になります。
          </p>
          <button class="button button-primary" @click="$emit('create')">
            <app-icon name="plus" :size="18" />{{ appOnlyList ? 'アプリを追加' : 'アカウントを追加' }}
          </button>
        </div>
        <div v-else-if="!visibleAccounts.length" class="empty-state">
          <span class="empty-icon"><app-icon name="search" :size="28" /></span>
          <h3>条件に合うアカウントがありません</h3>
          <p>検索ワードや絞り込み条件を変えてみてください。</p>
          <button class="button button-secondary" @click="resetFilters">
            すべてのアカウントを表示
          </button>
        </div>
        <template v-else>
          <div class="mobile-layout-control" role="group" aria-label="一覧の表示形式">
            <span>表示形式</span>
            <div class="layout-options">
              <button
                type="button"
                :aria-pressed="mobileLayout === 'table'"
                @click="setMobileLayout('table')"
              >表</button>
              <button
                type="button"
                :aria-pressed="mobileLayout === 'cards'"
                @click="setMobileLayout('cards')"
              >カード</button>
            </div>
          </div>
          <div v-if="canScrollLeft || canScrollRight" class="table-scroll-controls">
            <span>表を左右にスクロール</span>
            <button
              type="button"
              class="icon-button table-scroll-left"
              aria-label="表を左にスクロール"
              aria-controls="accounts-scroll"
              :disabled="!canScrollLeft"
              @click="scrollTable(-1)"
            ><app-icon name="chevron" :size="16" /></button>
            <button
              type="button"
              class="icon-button"
              aria-label="表を右にスクロール"
              aria-controls="accounts-scroll"
              :disabled="!canScrollRight"
              @click="scrollTable(1)"
            ><app-icon name="chevron" :size="16" /></button>
          </div>
          <div
            id="accounts-scroll"
            ref="tableWrap"
            class="table-wrap"
            role="region"
            aria-label="アカウント一覧の表示領域"
            :tabindex="canScrollLeft || canScrollRight ? 0 : null"
            @scroll.passive="updateTableScroll"
          >
            <table class="accounts-table">
              <colgroup>
                <col class="service-column" />
                <col class="id-column" />
                <col class="url-column" />
                <col class="storage-column" />
                <col class="factor-column" />
                <col class="category-column" />
                <col class="purpose-column" />
                <col class="actions-column" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">サービス</th>
                  <th scope="col">ログインID</th>
                  <th scope="col">ログインURL・アプリ</th>
                  <th scope="col">パスワードの保管場所</th>
                  <th scope="col">2段階認証</th>
                  <th scope="col">カテゴリ</th>
                  <th scope="col">用途</th>
                  <th class="actions-heading" scope="col">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(account, index) in visibleAccounts" :key="account.id">
                  <td class="service-cell">
                    <span class="service-avatar" :class="avatarColor(account)" aria-hidden="true">
                      <store-artwork :src="account.app_store_icon_url || appStoreIcons.get(account.app_store_url)">
                        <website-artwork :url="account.login_url">{{ account.service_name.slice(0, 1).toUpperCase() }}</website-artwork>
                      </store-artwork>
                    </span>
                    <div class="service-copy">
                      <button
                        class="service-name"
                        @click="$emit('edit', account)"
                      >
                        {{ account.service_name }}</button
                      ><span class="service-meta"
                        ><span class="badge row-review-badge" :class="'badge-' + reviewStatus(account, today).tone">{{ reviewStatus(account, today).label }}</span
                        ><a
                          v-if="safeUrl(account.login_url)"
                          :href="safeUrl(account.login_url)"
                          target="_blank"
                          rel="noopener noreferrer"
                          :aria-label="
                            account.service_name + 'のログイン画面を開く'
                          "
                          title="ログイン画面を開く"
                          ><app-icon name="external" :size="12" /></a
                      ></span>
                    </div>
                  </td>
                  <td class="id-cell" data-label="ログインID">
                    <div class="id-line">
                      <span :title="account.login_id">{{
                        account.login_id || '未設定'
                      }}</span
                      ><button
                        v-if="account.login_id"
                        class="icon-button copy-button"
                        :aria-label="
                          account.service_name + 'のログインIDをコピー'
                        "
                        @click="$emit('copy', account.login_id)"
                      >
                        <app-icon name="copy" :size="14" />
                      </button>
                    </div>
                    <span
                      v-if="
                        account.registered_email &&
                        account.registered_email !== account.login_id
                      "
                      class="cell-secondary"
                      :title="account.registered_email"
                      >{{ account.registered_email }}</span
                    >
                    <div v-if="account.uses_social_login === true" class="cell-secondary social-login-summary">
                      <span>ソーシャルログイン</span>
                      <ul class="social-login-accounts" aria-label="ソーシャルログインに使うアカウント">
                        <li v-for="linked in linkedSocialAccounts(account)" :key="linked.id">
                          <button
                            v-if="linked.service_name"
                            type="button"
                            class="social-login-account"
                            :aria-label="linked.service_name + 'の登録情報を開く'"
                            @click="$emit('edit', linked)"
                          >{{ linked.service_name }}</button>
                          <span v-else>アカウントを確認できません</span>
                        </li>
                      </ul>
                    </div>
                    <span v-else-if="account.uses_social_login === false" class="cell-secondary">
                      ソーシャルログイン：なし
                    </span>
                  </td>
                  <td class="url-cell" data-label="URL・アプリ">
                    <a
                      v-if="safeUrl(account.login_url)"
                      class="login-url-link"
                      :href="safeUrl(account.login_url)"
                      target="_blank"
                      rel="noopener noreferrer"
                      :title="safeUrl(account.login_url)"
                      :aria-label="account.service_name + 'のログインURLを開く'"
                    >{{ safeUrl(account.login_url) }}</a>
                    <span v-else-if="!account.has_mobile_app" class="missing-value">未設定</span>
                    <span v-if="account.has_mobile_app" class="mobile-app-label">
                      {{ account.is_app_only ? 'アプリのみ' : safeUrl(account.login_url) ? 'Web＋アプリ' : 'スマホアプリ対応' }}
                    </span>
                    <a
                      v-if="mobileAppLinks.get(account.id)"
                      class="mobile-app-link"
                      :href="mobileAppLinks.get(account.id).url"
                      :aria-label="account.service_name + 'を' + mobileAppLinks.get(account.id).label"
                      referrerpolicy="no-referrer"
                    >{{ mobileAppLinks.get(account.id).label }}<app-icon name="external" :size="12" /></a>
                    <a
                      v-if="appStoreLinks.get(account.id)"
                      class="mobile-app-link"
                      :href="appStoreLinks.get(account.id)"
                      :aria-label="account.service_name + 'をApp Storeで見る（iPhoneのみ）'"
                      target="_blank"
                      rel="noopener noreferrer"
                    ><span>App Storeで見る（iPhoneのみ）</span><app-icon name="external" :size="12" /></a>
                    <div v-if="account.registered_phone_number" class="cell-secondary registered-phone-summary">
                      <span>登録電話番号</span>
                      <span>{{ account.registered_phone_carrier }} {{ account.registered_phone_number }}</span>
                    </div>
                  </td>
                  <td class="storage-cell" data-label="保管場所">
                    <div v-if="storageLinkFor(account)" class="storage-links">
                      <a
                        class="storage-web-link"
                        :href="storageLinkFor(account).web"
                        target="_blank"
                        rel="noopener noreferrer"
                        :aria-label="account.storage_location + ' Web保管庫を開く'"
                      >
                        {{ account.storage_location }}
                        <app-icon name="external" :size="12" />
                      </a>
                      <a
                        v-if="storageLinkFor(account).app"
                        class="storage-app-link"
                        :href="storageLinkFor(account).app"
                        :aria-label="account.storage_location + 'アプリを開く'"
                        :title="account.storage_location + 'アプリを開く'"
                      >アプリを開く</a>
                    </div>
                    <span
                      v-else
                      :class="{ 'setting-notice-text': hasSettingNotice(account, 'no-storage') }"
                      >{{ hasSettingNotice(account, 'no-storage') ? '未設定' : account.storage_location }}</span
                    >
                  </td>
                  <td class="factor-cell" data-label="2段階認証">
                    <span
                      :class="[
                        'factor-label',
                        hasSettingNotice(account, 'no-two-factor') ? 'setting-notice-text' : '',
                      ]"
                      ><app-icon
                        v-if="account.two_factor && account.two_factor !== 'なし'"
                        name="shield"
                        :size="14"
                      />{{ hasSettingNotice(account, 'no-two-factor') ? '2FAなし' : twoFactorLabel(account) }}</span
                    >
                    <span v-if="account.passkey_location" class="cell-secondary passkey-location">パスキーの保管先：{{ account.passkey_location }}</span>
                  </td>
                  <td class="category-cell" data-label="カテゴリ">
                    {{ account.category || '未分類' }}
                  </td>
                  <td class="purpose-cell" data-label="用途">
                    <span v-if="accountPurposeType(account)" class="purpose-tag">{{ accountPurposeType(account) }}</span>
                    <span v-else class="missing-value">未設定</span>
                    <details v-if="account.purpose_description" class="purpose-details">
                      <summary>
                        <span class="purpose-show">説明を見る</span>
                        <span class="purpose-hide">説明を閉じる</span>
                      </summary>
                      <p>{{ account.purpose_description }}</p>
                    </details>
                  </td>
                  <td class="actions-cell">
                    <div class="account-actions">
                      <button
                        class="icon-button"
                        :disabled="saving"
                        :aria-label="
                          account.service_name + 'のパス更新日を今日に設定'
                        "
                        title="パス更新日を今日に設定"
                        @click="$emit('review', account)"
                      >
                        <app-icon name="check" :size="17" /></button
                      ><button
                        class="icon-button"
                        :disabled="saving"
                        :aria-label="account.service_name + 'を編集'"
                        title="編集"
                        @click="$emit('edit', account)"
                      >
                        <app-icon name="edit" :size="16" /></button
                      ><button
                        class="icon-button duplicate-button"
                        :disabled="saving"
                        :aria-label="account.service_name + 'を複製'"
                        title="複製"
                        @click="$emit('duplicate', account)"
                      >
                        <app-icon name="copy" :size="15" /><span>複製</span></button
                      ><button
                        class="icon-button danger-hover"
                        :disabled="saving"
                        :aria-label="account.service_name + 'を台帳から削除'"
                        title="台帳から削除"
                        @click="$emit('delete', account)"
                      >
                        <app-icon name="trash" :size="16" />
                      </button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <div v-if="accounts.length" class="table-footer">
          <span
            ><span class="status-dot"></span>全
            {{ accounts.length }} 件のアカウント</span
          ><span>「✓」でパス更新日を今日に設定できます</span>
        </div>
      </template>
    </section>
    <div class="ledger-tip">
      <span class="tip-icon"><app-icon name="lock" :size="17" /></span>
      <div>
        <strong>パスワードは、ここには書かない。</strong>
        <p>
          保管場所だけを記録しましょう。パスワード・認証コード・リカバリーコードは、それぞれの保管先で管理してください。
        </p>
      </div>
    </div>
  </section>
</template>

<script>
import AppIcon from '../components/AppIcon.vue';
import StoreArtwork from '../components/StoreArtwork.vue';
import WebsiteArtwork from '../components/WebsiteArtwork.vue';
import { lookupAppStoreIcons } from '../services/app-store.js';
import { iphoneAppStoreLink, verifiedMobileAppLink } from '../config/mobile-app-links.js';
import { storageLinks } from '../config/storage-links.js';
import { displayTwoFactor } from '../utils/two-factor.js';
import {
  accountPurposeType,
  reviewStatus,
  hasSettingNotice,
  filterAccounts,
  matchesAccessMethod,
  socialLoginAccountIds,
  safeUrl,
  displayDate,
  todayString,
} from '../utils/ledger.js';

const mobileLayoutKey = 'account-manager.mobile-layout';
const settingsCheckKey = 'account-manager.settings-check-open';
const accessFilterLabels = Object.freeze({
  web: 'Web（URLあり）',
  app: 'スマホアプリ対応',
});

function defaultFilters() {
  return { search: '', category: '', storage: null, access: '', purpose: null, review: '', notice: '' };
}

export default {
  components: { AppIcon, StoreArtwork, WebsiteArtwork },
  props: {
    appOnlyList: Boolean,
    allAccounts: { type: Array, required: true },
    accounts: { type: Array, required: true },
    options: { type: Object, required: true },
    loading: Boolean,
    loadError: String,
    saving: Boolean,
  },
  emits: ['create', 'edit', 'duplicate', 'delete', 'review', 'retry', 'copy'],
  data: () => ({
    filters: defaultFilters(),
    accessFilterLabels,
    sort: 'updated',
    mobileLayout: 'table',
    settingsCheckOpen: true,
    today: todayString(),
    clock: null,
    tableResizeObserver: null,
    canScrollLeft: false,
    canScrollRight: false,
    appStoreIcons: new Map(),
  }),
  computed: {
    unavailable() {
      return this.loading || !!this.loadError;
    },
    reviewCount() {
      return this.scopedAccounts.filter(
        (account) => reviewStatus(account, this.today).needsReview,
      ).length;
    },
    settingNotices() {
      return [
        { key: 'no-two-factor', label: '2FAなし', icon: 'shield' },
        { key: 'no-storage', label: '保管場所未設定', icon: 'lock' },
      ].map((notice) => ({
        ...notice,
        count: this.scopedAccounts.filter((account) => hasSettingNotice(account, notice.key)).length,
      }));
    },
    activeNoticeLabel() {
      return this.settingNotices.find((notice) => notice.key === this.filters.notice)?.label ?? '';
    },
    storageSummaryLabel() {
      if (this.filters.storage === null) return 'すべての保管場所';
      return this.filters.storage || '保管場所未設定';
    },
    storageAccounts() {
      if (this.filters.storage === null) return this.accounts;
      return this.accounts.filter(
        (account) => (account.storage_location?.trim() ?? '') === this.filters.storage,
      );
    },
    scopedAccounts() {
      if (!this.filters.access) return this.storageAccounts;
      return this.storageAccounts.filter((account) =>
        matchesAccessMethod(account, this.filters.access),
      );
    },
    accountsById() {
      return new Map(this.allAccounts.map((item) => [item.id, item]));
    },
    mobileAppLinks() {
      return new Map(this.accounts.map((account) => [
        account.id, verifiedMobileAppLink(account, navigator),
      ]));
    },
    appStoreLinks() {
      return new Map(this.accounts.map((account) => [
        account.id, iphoneAppStoreLink(account, navigator),
      ]));
    },
    hasFilters() {
      return this.filters.storage !== null || this.filters.purpose !== null ||
        Object.values(this.filters).some(Boolean);
    },
    visibleAccounts() {
      return filterAccounts(this.scopedAccounts, this.filters, this.today).sort(
        (a, b) => {
          if (this.sort === 'review') {
            const difference =
              Number(reviewStatus(b, this.today).needsReview) -
              Number(reviewStatus(a, this.today).needsReview);
            if (difference) return difference;
          }
          if (this.sort === 'updated')
            return (
              b.updated_at.localeCompare(a.updated_at) ||
              a.service_name.localeCompare(b.service_name, 'ja')
            );
          return a.service_name.localeCompare(b.service_name, 'ja');
        },
      );
    },
  },
  watch: {
    accounts: {
      immediate: true,
      async handler(accounts) {
        const urls = new Set(accounts
          .filter((account) => account.has_mobile_app && account.app_store_url && !account.app_store_icon_url)
          .map((account) => account.app_store_url));
        const pending = [...urls].filter((url) => !this.appStoreIcons.has(url));
        for (const url of pending) this.appStoreIcons.set(url, '');
        if (!pending.length) return;
        const icons = await lookupAppStoreIcons(pending);
        for (const [url, icon] of icons) this.appStoreIcons.set(url, icon);
      },
    },
    options(options) {
      if (this.filters.storage && !options.storage_location.includes(this.filters.storage))
        this.filters.storage = null;
      if (this.filters.purpose && !options.purpose_type.includes(this.filters.purpose))
        this.filters.purpose = null;
      if (this.filters.category && !options.category.includes(this.filters.category))
        this.filters.category = '';
    },
  },
  mounted() {
    try {
      if (window.localStorage.getItem(mobileLayoutKey) === 'cards') this.mobileLayout = 'cards';
      this.settingsCheckOpen = window.localStorage.getItem(settingsCheckKey) !== 'false';
    } catch {
      // 保存領域を使えない場合は、初期表示の「表」を使う。
    }
    this.clock = setInterval(() => {
      this.today = todayString();
    }, 60000);
    this.tableResizeObserver = new ResizeObserver(this.updateTableScroll);
    this.tableResizeObserver.observe(this.$refs.ledgerPanel);
    this.updateTableScroll();
  },
  updated() {
    this.updateTableScroll();
  },
  beforeUnmount() {
    clearInterval(this.clock);
    this.tableResizeObserver.disconnect();
  },
  methods: {
    accountPurposeType,
    reviewStatus,
    hasSettingNotice,
    linkedSocialAccounts(account) {
      return socialLoginAccountIds(account).map((id) => this.accountsById.get(id) ?? { id });
    },
    safeUrl,
    displayDate,
    setMobileLayout(layout) {
      this.mobileLayout = layout;
      try {
        window.localStorage.setItem(mobileLayoutKey, layout);
      } catch {
        // 保存領域を使えない場合も、この画面では切り替えられる。
      }
    },
    toggleSettingsCheck() {
      this.settingsCheckOpen = !this.settingsCheckOpen;
      try {
        window.localStorage.setItem(settingsCheckKey, String(this.settingsCheckOpen));
      } catch {
        // 保存領域を使えない場合も開閉できる。
      }
    },
    updateTableScroll() {
      const tableWrap = this.$refs.tableWrap;
      const left = tableWrap?.scrollLeft ?? 0;
      const end = tableWrap ? tableWrap.scrollWidth - tableWrap.clientWidth : 0;
      this.canScrollLeft = left > 1;
      this.canScrollRight = left < end - 1;
    },
    scrollTable(direction) {
      const tableWrap = this.$refs.tableWrap;
      const serviceWidth = tableWrap.querySelector('th').offsetWidth;
      tableWrap.scrollBy(direction * (tableWrap.clientWidth - serviceWidth), 0);
    },
    storageLinkFor(account) {
      const location = account.storage_location?.trim();
      return Object.hasOwn(storageLinks, location)
        ? storageLinks[location]
        : null;
    },
    twoFactorLabel(account) {
      return displayTwoFactor(account.two_factor) || '未設定・未確認';
    },
    categoryCount(category) {
      return this.scopedAccounts.filter((account) => account.category === category)
        .length;
    },
    resetFilters() {
      this.filters = defaultFilters();
    },
    clearAttentionFilters() {
      this.filters.review = '';
      this.filters.notice = '';
    },
    clearAccountSearch() {
      this.filters.search = '';
      this.filters.category = '';
      this.filters.purpose = null;
    },
    showStorageReviews() {
      this.clearAccountSearch();
      this.filters.notice = '';
      this.filters.review = 'needed';
    },
    showSettingNotice(notice) {
      if (this.filters.notice === notice) {
        this.filters.notice = '';
        return;
      }
      this.clearAccountSearch();
      this.filters.review = '';
      this.filters.notice = notice;
    },
    avatarColor(account) {
      const colors = ['mint', 'violet', 'blue', 'amber', 'rose', 'slate'];
      return colors[
        [...account.service_name].reduce(
          (sum, char) => sum + char.codePointAt(0),
          0,
        ) % colors.length
      ];
    },
  },
};
</script>
