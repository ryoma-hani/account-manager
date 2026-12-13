<template>
  <dialog
    ref="dialog"
    class="site-picker-dialog"
    aria-labelledby="site-picker-title"
    @cancel.prevent="$emit('close')"
    @click="backdrop"
  >
    <header class="site-picker-header">
      <div>
        <span class="eyebrow">{{ appOnly ? 'アプリのみ' : 'ログイン情報を追加' }}</span>
        <h2 id="site-picker-title">{{ appOnly ? 'アプリを選ぶ' : 'サービスを選ぶ' }}</h2>
      </div>
      <button class="icon-button" aria-label="閉じる" @click="$emit('close')">
        <app-icon name="close" />
      </button>
    </header>
    <div class="site-picker-search-area">
      <label class="site-picker-search" for="site-picker-search">
        <app-icon name="search" :size="21" />
        <input
          id="site-picker-search"
          ref="search"
          v-model="query"
          @keydown.enter.prevent="findInAppStore"
          type="search"
          :aria-label="appOnly ? 'アプリを検索' : 'Webサイト・アプリを検索'"
          :placeholder="appOnly ? 'アプリを検索' : 'Webサイト・アプリを検索'"
          autocomplete="off"
          maxlength="200"
        />
      </label>
      <p>{{ appOnly ? 'アプリ名と、該当するカテゴリ・用途種別の候補が入力されます。' : '選ぶとサービス名・ログインURL・カテゴリの候補が入力されます。' }}</p>
      <button v-if="appOnly && query.trim()" class="button button-secondary site-picker-store-search"
        type="button" :disabled="storeLoading" @click="findInAppStore">
        {{ storeLoading ? 'App Storeを検索中…' : 'App Storeで検索' }}
      </button>
    </div>
    <div class="site-picker-list" :aria-label="storeResults ? 'App Storeの検索結果' : 'よく使われるサービス'" :aria-busy="storeLoading">
      <button
        v-for="site in storeResults ?? filteredSites"
        :key="site.appStoreUrl || site.name"
        class="site-picker-item"
        type="button"
        @click="$emit('select', site)"
      >
        <span
          class="site-picker-mark"
          :class="{
            'site-picker-mark-google': site.logo === 'google',
            'site-picker-mark-amazon': site.name === 'Amazon',
          }"
          aria-hidden="true"
        >
          <store-artwork v-if="site.appStoreUrl" :src="site.iconUrl">{{ site.name[0] }}</store-artwork>
          <img
            v-else-if="(site.logo || site.name === 'Amazon') && !failedLogos.includes(site.name)"
            :src="logoUrl(site)"
            alt=""
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            @error="hideLogo(site.name)"
          />
          <span v-else>{{ site.name[0] }}</span>
        </span>
        <span class="site-picker-copy">
          <strong>{{ site.name }}</strong>
          <small>{{ site.developer || (appOnly ? site.category : site.host) }}</small>
        </span>
        <app-icon name="chevron" :size="18" />
      </button>
      <p v-if="storeError" class="site-picker-empty" role="status">{{ storeError }}</p>
      <p v-else-if="!storeLoading && !(storeResults ?? filteredSites).length" class="site-picker-empty" role="status">
        {{ appOnly && !storeResults ? '候補にないアプリは、App Storeで検索できます。' : '一致する候補はありません。「その他」から入力できます。' }}
      </p>
    </div>
    <footer class="site-picker-footer">
      <span>一覧にないサービスは手入力できます。</span>
      <button class="button button-secondary" type="button" @click="manualEntry">
        その他（自分で入力）
      </button>
    </footer>
  </dialog>
</template>
<script>
import AppIcon from './AppIcon.vue';
import StoreArtwork from './StoreArtwork.vue';
import { searchAppStore } from '../services/app-store.js';
export default {
  components: { AppIcon, StoreArtwork },
  props: {
    sites: { type: Array, required: true },
    appOnly: Boolean,
  },
  emits: ['close', 'select', 'manual'],
  data() {
    return { query: '', failedLogos: [], storeResults: null, storeLoading: false, storeError: '', searchVersion: 0 };
  },
  watch: {
    query() {
      this.searchVersion++;
      this.storeResults = null;
      this.storeLoading = false;
      this.storeError = '';
    },
  },
  computed: {
    sitesWithHosts() {
      return this.sites.map((site) => ({
        ...site,
        host: site.url ? new URL(site.url).hostname.replace(/^www\./, '') : '',
      }));
    },
    filteredSites() {
      const query = this.normalize(this.query);
      if (!query) return this.sitesWithHosts;
      return this.sitesWithHosts.filter(
        (site) => [site.name, site.host, ...(site.aliases ?? [])].some(
          (label) => this.normalize(label).includes(query),
        ),
      );
    },
  },
  mounted() {
    this.$refs.dialog.showModal();
    this.$nextTick(() => this.$refs.search?.focus());
  },
  beforeUnmount() {
    this.searchVersion++;
    this.$refs.dialog?.close();
  },
  methods: {
    async findInAppStore() {
      const term = this.query.trim();
      if (!this.appOnly || !term || this.storeLoading) return;
      const version = ++this.searchVersion;
      this.storeLoading = true;
      this.storeError = '';
      try {
        const results = await searchAppStore(term);
        if (version === this.searchVersion) this.storeResults = results;
      } catch {
        if (version === this.searchVersion) {
          this.storeError = 'App Storeの検索に失敗しました。再試行するか、「その他」から入力してください。';
        }
      } finally {
        if (version === this.searchVersion) this.storeLoading = false;
      }
    },
    logoUrl(site) {
      if (site.logo === 'google')
        return 'https://developers.google.com/static/identity/images/g-logo.png';
      if (site.name === 'Amazon') return 'https://www.amazon.co.jp/favicon.ico';
      return `https://cdn.simpleicons.org/${encodeURIComponent(site.logo)}`;
    },
    hideLogo(name) {
      if (!this.failedLogos.includes(name)) this.failedLogos.push(name);
    },
    normalize(value) {
      return value.normalize('NFKC').toLocaleLowerCase();
    },
    manualEntry() {
      this.$emit('manual', this.query.trim());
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
          this.$emit('close');
      }
    },
  },
};
</script>
