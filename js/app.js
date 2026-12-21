// CDNのdeferスクリプトがすべて実行されてから共有ESMを初期化する。
if (document.readyState === 'loading')
  await new Promise((resolve) =>
    document.addEventListener('DOMContentLoaded', resolve, { once: true }),
  );

try {
  if (!window.Vue || !window['vue3-sfc-loader'])
    throw new Error(
      '画面ライブラリを読み込めませんでした。通信環境を確認して再読み込みしてください。',
    );
  const [
    { loadSfc },
    auth,
    repository,
    { errorMessage },
    ledger,
    { freshOptions, normalizeOptions },
    { demoAccounts, demoPhoneLines },
    { popularSites, popularApps, suggestAccountClassification },
    { readExtensionDraft },
    { readAppStoreDraft },
    { lookupAppStoreApp },
  ] = await Promise.all([
    import('./sfc-loader.js?v=24'),
    import('./services/auth.js?v=2'),
    import('./services/accounts.js?v=20'),
    import('./services/supabase.js'),
    import('./utils/ledger.js?v=17'),
    import('./config/options.js?v=6'),
    import('./services/demo.js?v=20'),
    import('./config/site-catalog.js?v=8'),
    import('./utils/extension-draft.js?v=7'),
    import('./utils/app-store-draft.js?v=6'),
    import('./services/app-store.js?v=3'),
  ]);
  let { requested: extensionDraftRequested, values: pendingExtensionDraft } = await readExtensionDraft();
  let pendingAppStoreDraft = null;
  let appStoreShareGeneration = 0;
  const { createApp, defineAsyncComponent, ref } = window.Vue;
  const component = (path) => defineAsyncComponent(() => loadSfc(path));
  const screenLoadError = ref(false);
  let noticeTimer;
  let dataGeneration = 0;
  let authGeneration = 0;
  let settingsCheckRevision = 0;
  const legacySettingsCheckKey = 'account-manager.settings-check-open';
  const demoSettingsCheckKey = 'account-manager.demo-settings-check-open';
  function readLocalSettingsCheck(key) {
    try {
      const value = window.localStorage.getItem(key);
      return value === 'true' ? true : value === 'false' ? false : null;
    } catch {
      return null;
    }
  }
  let unsubscribe;
  const app = createApp({
    setup() {
      return { screenLoadError, reloadPage: () => window.location.reload() };
    },
    components: {
      HomePage: component('js/pages/Home.vue'),
      PhoneLinesPage: component('js/pages/PhoneLines.vue'),
      SettingsPage: component('js/pages/Settings.vue'),
      LoginPanel: component('js/components/LoginPanel.vue'),
      AppNotice: component('js/components/AppNotice.vue'),
      AppIcon: component('js/components/AppIcon.vue'),
      AccountEditor: component('js/components/AccountEditor.vue'),
      SitePicker: component('js/components/SitePicker.vue'),
      ConfirmDialog: component('js/components/ConfirmDialog.vue'),
    },
    data: () => ({
      booting: true,
      session: null,
      workspaceReady: false,
      secondFactors: [],
      authCheckError: '',
      isDemo: false,
      view: 'home',
      sidebarOpen: true,
      accounts: [],
      phoneLines: [],
      options: freshOptions(),
      settingsCheckOpen: true,
      settingsCheckSaving: false,
      loading: false,
      saving: false,
      authBusy: false,
      passwordSaving: false,
      passwordError: '',
      passwordChanged: 0,
      authError: '',
      loadError: '',
      settingsError: '',
      deleteError: '',
      notice: null,
      editors: [],
      sitePickerOpen: false,
      deleteTarget: null,
    }),
    computed: {
      editorOpen() {
        return this.editors.length > 0;
      },
      siteCatalog() {
        return this.view === 'apps' ? popularApps : popularSites;
      },
      appAccounts() {
        return this.accounts.filter(account => account.is_app_only);
      },
      mainAccounts() {
        return this.accounts.filter(account => !account.is_app_only);
      },
      userInitial() {
        return (this.session?.user.email?.[0] ?? 'M').toUpperCase();
      },
    },
    mounted() {
      window.addEventListener('hashchange', this.receiveAppStoreDraft);
      window.addEventListener('focus', this.refreshSettingsCheck);
      window.addEventListener('pageshow', this.refreshSettingsCheck);
      document.addEventListener('visibilitychange', this.refreshSettingsCheck);
      this.receiveAppStoreDraft();
      unsubscribe = auth.onSessionChange((_event, session) => this.syncSession(session));
      if (extensionDraftRequested && !pendingExtensionDraft)
        this.notify('下書きを受け取れませんでした。Vivaldiで「台帳に追加」を押し直してください。', 'error');
    },
    beforeUnmount() {
      unsubscribe?.();
      window.removeEventListener('hashchange', this.receiveAppStoreDraft);
      window.removeEventListener('focus', this.refreshSettingsCheck);
      window.removeEventListener('pageshow', this.refreshSettingsCheck);
      document.removeEventListener('visibilitychange', this.refreshSettingsCheck);
      authGeneration += 1;
      clearTimeout(noticeTimer);
    },
    watch: {
      view(view) {
        if (view === 'home' || view === 'apps') this.refreshSettingsCheck();
      },
    },
    methods: {
      suggestAccountClassification,
      readSocialServicesOpen(accountId) {
        return repository.readSocialServicesOpen(accountId, this.session.user.id);
      },
      writeSocialServicesOpen(accountId, open, onlyIfMissing) {
        return repository.writeSocialServicesOpen(accountId, this.session.user.id, open, onlyIfMissing);
      },
      async syncSession(session) {
        if (this.isDemo && !session) return;
        const generation = ++authGeneration;
        if (session?.user.id !== this.session?.user.id) {
          if (this.session) {
            pendingExtensionDraft = null;
            pendingAppStoreDraft = null;
          }
          this.workspaceReady = false;
          this.secondFactors = [];
          this.resetWorkspace();
        }
        this.session = session;
        this.authCheckError = '';
        if (!session) {
          this.booting = false;
          return;
        }
        this.isDemo = false;
        this.booting = !this.workspaceReady && !this.secondFactors.length;
        try {
          const factors = await auth.readSecondFactor(session.access_token);
          if (generation !== authGeneration) return;
          if (factors !== null) {
            if (this.workspaceReady) this.resetWorkspace();
            this.workspaceReady = false;
            this.secondFactors = factors;
            if (!factors.length)
              this.authCheckError = '利用できる認証アプリがありません。管理者にご確認ください。';
          } else {
            const needsLoad = !this.workspaceReady;
            this.secondFactors = [];
            this.workspaceReady = true;
            if (needsLoad) this.loadAccounts();
          }
        } catch (error) {
          if (generation !== authGeneration) return;
          if (this.workspaceReady) this.resetWorkspace();
          this.workspaceReady = false;
          this.secondFactors = [];
          this.authCheckError = errorMessage(error);
        } finally {
          if (generation === authGeneration) this.booting = false;
        }
      },
      async verifyLogin({ factorId, code }) {
        if (this.authBusy || !this.secondFactors.some(({ id }) => id === factorId)) return;
        this.authBusy = true;
        this.authError = '';
        try {
          await auth.verifySecondFactor(factorId, code);
        } catch (error) {
          this.authError = auth.secondFactorErrorMessage(error);
        } finally {
          this.authBusy = false;
        }
      },
      notify(message, kind = 'success') {
        clearTimeout(noticeTimer);
        this.notice = { message, kind };
        noticeTimer = setTimeout(() => {
          this.notice = null;
        }, 5000);
      },
      resetWorkspace() {
        dataGeneration += 1;
        settingsCheckRevision += 1;
        this.accounts = [];
        this.phoneLines = [];
        this.options = freshOptions();
        this.settingsCheckOpen = true;
        this.settingsCheckSaving = false;
        this.view = 'home';
        this.loading = false;
        this.loadError = '';
        this.settingsError = '';
        this.passwordError = '';
        this.deleteError = '';
        this.editors = [];
        this.sitePickerOpen = false;
        this.deleteTarget = null;
        this.notice = null;
      },
      async login({ email, password }) {
        this.authBusy = true;
        this.authError = '';
        try {
          await auth.signIn(email, password);
        } catch (error) {
          this.authError = errorMessage(error);
        } finally {
          this.authBusy = false;
        }
      },
      startDemo() {
        this.resetWorkspace();
        this.isDemo = true;
        this.settingsCheckOpen = readLocalSettingsCheck(demoSettingsCheckKey)
          ?? readLocalSettingsCheck(legacySettingsCheckKey) ?? true;
        this.accounts = demoAccounts();
        this.phoneLines = demoPhoneLines();
        this.booting = false;
        this.openExtensionDraft();
        this.openAppStoreDraft();
      },
      async logout() {
        if (this.saving || this.passwordSaving || this.settingsCheckSaving) return;
        this.authBusy = true;
        try {
          if (!this.isDemo) await auth.signOut();
          pendingExtensionDraft = null;
          pendingAppStoreDraft = null;
          this.isDemo = false;
          this.syncSession(null);
          this.resetWorkspace();
          this.authError = '';
        } catch (error) {
          this.notify(errorMessage(error), 'error');
        } finally {
          this.authBusy = false;
        }
      },
      async loadAccounts() {
        if (!this.workspaceReady || !this.session || this.isDemo) return;
        const generation = ++dataGeneration;
        const userId = this.session.user.id;
        this.loading = true;
        this.loadError = '';
        try {
          const [accounts, settings] = await Promise.all([
            repository.listAccounts(userId),
            repository.readUserSettings(userId),
          ]);
          if (generation !== dataGeneration) return;
          this.accounts = accounts;
          this.options = settings.options;
          this.phoneLines = settings.phoneLines;
          const legacyOpen = readLocalSettingsCheck(legacySettingsCheckKey);
          this.settingsCheckOpen = settings.settingsCheckOpen ?? legacyOpen ?? true;
          if (legacyOpen !== null) {
            try {
              if (settings.settingsCheckOpen === null) {
                const open = await repository.writeSettingsCheckOpen(legacyOpen, userId, true);
                if (generation !== dataGeneration) return;
                this.settingsCheckOpen = open;
              }
              // 以前の端末内設定は一度だけ引き継ぎ、以降は利用者の設定を使う。
              try {
                window.localStorage.removeItem(legacySettingsCheckKey);
              } catch {
                // 削除できない場合も、保存済みの共有設定を優先する。
              }
            } catch (error) {
              if (generation !== dataGeneration) return;
              this.notify('開閉状態の引き継ぎに失敗しました。' + errorMessage(error), 'error');
            }
          }
          this.openExtensionDraft();
        } catch (error) {
          if (generation === dataGeneration) {
            this.accounts = [];
            this.loadError = errorMessage(error);
          }
        } finally {
          if (generation === dataGeneration) {
            this.loading = false;
            this.openAppStoreDraft();
          }
        }
      },
      async refreshSettingsCheck() {
        if (document.visibilityState !== 'visible' || !this.workspaceReady || !this.session ||
            this.isDemo || this.loading || this.loadError || this.settingsCheckSaving) return;
        const generation = dataGeneration;
        const revision = ++settingsCheckRevision;
        try {
          const settings = await repository.readUserSettings(this.session.user.id);
          if (generation === dataGeneration && revision === settingsCheckRevision)
            this.settingsCheckOpen = settings.settingsCheckOpen ?? true;
        } catch (error) {
          if (generation === dataGeneration && revision === settingsCheckRevision)
            this.notify('開閉状態を取得できませんでした。' + errorMessage(error), 'error');
        }
      },
      async saveSettingsCheckOpen(open) {
        if (this.loading || this.loadError || this.settingsCheckSaving) return;
        if (this.isDemo) {
          this.settingsCheckOpen = open;
          try {
            window.localStorage.setItem(demoSettingsCheckKey, String(open));
          } catch {
            // 保存領域を使えない場合も開閉できる。
          }
          return;
        }
        if (!this.workspaceReady || !this.session) return;
        const previous = this.settingsCheckOpen;
        const generation = dataGeneration;
        settingsCheckRevision += 1;
        this.settingsCheckOpen = open;
        this.settingsCheckSaving = true;
        try {
          const savedOpen = await repository.writeSettingsCheckOpen(open, this.session.user.id);
          if (generation === dataGeneration) this.settingsCheckOpen = savedOpen;
        } catch (error) {
          if (generation === dataGeneration) {
            this.settingsCheckOpen = previous;
            this.notify('開閉状態を保存できませんでした。' + errorMessage(error), 'error');
          }
        } finally {
          if (generation === dataGeneration) this.settingsCheckSaving = false;
        }
      },
      openEditor(account = null) {
        if (this.loading || this.loadError || this.saving) return;
        if (!account) {
          this.sitePickerOpen = true;
          return;
        }
        this.sitePickerOpen = false;
        const openIndex = this.editors.findIndex((editor) => editor.account?.id === account.id);
        if (openIndex >= 0) {
          this.editors.splice(openIndex + 1);
          return;
        }
        this.editors.push({ key: crypto.randomUUID(), account, initialValues: null, error: '' });
      },
      createSocialAccount(provider) {
        if (!provider || this.loading || this.loadError || this.saving) return;
        this.editors.push({
          key: crypto.randomUUID(),
          account: null,
          initialValues: {
            service_name: `${provider.name}アカウント`,
            login_url: provider.url,
          },
          duplicateSourceName: '',
          error: '',
        });
      },
      duplicateAccount(account) {
        if (this.loading || this.loadError || this.saving || this.editorOpen) return;
        this.openNewAccount(ledger.duplicateAccountDraft(account), account.service_name);
      },
      openEditorForSite(site) {
        if (this.view === 'apps') {
          this.openNewAccount({
            service_name: site.name,
            app_store_url: site.appStoreUrl || (site.appStoreId ? `https://apps.apple.com/jp/app/id${site.appStoreId}` : ''),
            app_store_icon_url: site.iconUrl || '',
            appStoreGenre: site.genre || '',
            is_app_only: true,
            has_mobile_app: true,
          });
          return;
        }
        this.openNewAccount({
          service_name: site.name,
          login_url: site.url,
        });
      },
      openExtensionDraft() {
        if (!pendingExtensionDraft) return;
        this.openNewAccount(pendingExtensionDraft);
        pendingExtensionDraft = null;
        this.notify('入力された内容を確認して保存してください。');
      },
      receiveAppStoreDraft() {
        const draft = readAppStoreDraft(location.hash);
        if (!draft) return;

        const url = new URL(location.href);
        url.hash = '';
        history.replaceState(history.state, '', url);
        if (!draft.valid) {
          this.notify('App Storeのアプリ詳細ページから共有してください。', 'error');
          return;
        }
        pendingAppStoreDraft = draft;
        appStoreShareGeneration++;
        this.openAppStoreDraft();
      },
      async openAppStoreDraft() {
        if (!pendingAppStoreDraft || (!this.workspaceReady && !this.isDemo) ||
            this.loading || this.loadError) return;
        const draft = pendingAppStoreDraft;
        pendingAppStoreDraft = null;
        if (this.editorOpen || this.sitePickerOpen || this.deleteTarget || this.saving) {
          this.notify('開いている操作を終えてから、App Storeで再度共有してください。', 'error');
          return;
        }
        const shareGeneration = appStoreShareGeneration;
        const workspaceGeneration = dataGeneration;
        const listing = await lookupAppStoreApp(draft);
        const name = draft.site?.name || listing?.name || '';
        if (shareGeneration !== appStoreShareGeneration || workspaceGeneration !== dataGeneration ||
            (!this.workspaceReady && !this.isDemo)) return;
        if (this.editorOpen || this.sitePickerOpen || this.deleteTarget || this.saving) {
          this.notify('開いている操作を終えてから、App Storeで再度共有してください。', 'error');
          return;
        }
        this.view = 'apps';
        this.openNewAccount({
          service_name: name,
          app_store_url: draft.url,
          app_store_icon_url: listing?.iconUrl || '',
          appStoreGenre: listing?.genre || '',
          is_app_only: true,
          has_mobile_app: true,
        });
        if (!name) this.notify('App Storeの掲載名を取得できませんでした。サービス名を入力してください。');
      },
      openNewAccount(initialValues, duplicateSourceName = '') {
        this.sitePickerOpen = false;
        this.editors = [{ key: crypto.randomUUID(), account: null, initialValues, duplicateSourceName, error: '' }];
      },
      openEditorManually(serviceName = '') {
        this.openEditorForSite({
          name: serviceName,
          url: '',
        });
      },
      closeSitePicker() {
        this.sitePickerOpen = false;
      },
      closeEditor() {
        if (!this.saving) this.editors.pop();
      },
      async saveAccount(values) {
        if (this.saving) return;
        const editor = this.editors.at(-1);
        if (!editor) return;
        const previous = editor.account;
        const isSocialAccount = values.is_social_login_account === true;
        const accountValues = { ...values };
        delete accountValues.is_social_login_account;
        const validation = ledger.validateAccount(accountValues, undefined, previous);
        if (validation) {
          editor.error = validation;
          return;
        }
        const generation = dataGeneration;
        this.saving = true;
        editor.error = '';
        try {
          const account = this.isDemo
            ? {
                ...accountValues,
                ...ledger.accountPayload(accountValues),
                id: accountValues.id ?? crypto.randomUUID(),
                user_id: 'sample',
                created_at: values.created_at ?? new Date().toISOString(),
                updated_at: new Date().toISOString(),
              }
            : await repository.upsertAccount(accountValues, this.session.user.id, previous);
          if (generation !== dataGeneration) return;
          const socialIds = new Set(this.options.social_login_account_ids ?? []);
          if (isSocialAccount) socialIds.add(account.id); else socialIds.delete(account.id);
          const nextOptions = { ...this.options, social_login_account_ids: [...socialIds] };
          if (!this.isDemo) await repository.writeOptions(nextOptions, this.session.user.id);
          if (generation !== dataGeneration) return;
          this.options = normalizeOptions(nextOptions);
          this.accounts = [
            account,
            ...this.accounts.filter((item) => item.id !== account.id),
          ];
          this.editors.pop();
          if (previous && !!previous.is_app_only !== account.is_app_only) {
            if (!this.editorOpen) this.view = account.is_app_only ? 'apps' : 'home';
            this.notify(account.is_app_only ? '「アプリのみ」に移動しました。' : '「Web＋アプリ」としてアカウント一覧に移動しました。');
            return;
          }
          this.notify(
            editor.duplicateSourceName
              ? '複製したアカウントを追加しました。'
              : values.id
              ? '登録情報を更新しました。'
              : 'アカウントを追加しました。',
          );
        } catch (error) {
          if (generation === dataGeneration)
            editor.error = error.code === '23503'
              ? '選択したアカウントが見つかりません。再読み込みして選び直してください。'
              : error.code === 'PGRST116'
                ? '別の画面で登録が移動または削除されました。台帳を再読み込みしてください。'
                : errorMessage(error);
        } finally {
          this.saving = false;
        }
      },
      closeDelete() {
        if (!this.saving) {
          this.deleteTarget = null;
          this.deleteError = '';
        }
      },
      async deleteAccount() {
        if (this.saving || !this.deleteTarget) return;
        const generation = dataGeneration;
        const target = this.deleteTarget;
        this.saving = true;
        this.deleteError = '';
        try {
          const dependent = this.accounts.find((item) => ledger.socialLoginAccountIds(item).includes(target.id));
          if (dependent) {
            this.deleteError = '「' + dependent.service_name + '」のログインに使われています。先に紐付けを変更してください。';
            return;
          }
          if (!this.isDemo)
            await repository.removeAccount(target.id, this.session.user.id);
          if (generation !== dataGeneration) return;
          this.accounts = this.accounts.filter((item) => item.id !== target.id);
          this.deleteTarget = null;
          this.notify('台帳からアカウントを削除しました。');
        } catch (error) {
          if (generation === dataGeneration)
            this.deleteError = error.code === '23503'
              ? '他のアカウントのログインに使われています。再読み込みして紐付けを確認してください。'
              : errorMessage(error);
        } finally {
          this.saving = false;
        }
      },
      async markReviewed(account) {
        if (this.saving) return;
        const generation = dataGeneration;
        this.saving = true;
        try {
          const updated = this.isDemo
            ? {
                ...account,
                last_reviewed_on: ledger.todayString(),
                updated_at: new Date().toISOString(),
              }
            : await repository.reviewAccount(
                account.id,
                this.session.user.id,
                ledger.todayString(),
              );
          if (generation !== dataGeneration) return;
          this.accounts = this.accounts.map((item) =>
            item.id === updated.id ? updated : item,
          );
          this.notify('パス更新日を今日に設定しました。');
        } catch (error) {
          if (generation === dataGeneration)
            this.notify(errorMessage(error), 'error');
        } finally {
          this.saving = false;
        }
      },
      async saveSettings(options) {
        if (this.saving || this.loading || this.loadError) return;
        const generation = dataGeneration;
        this.saving = true;
        this.settingsError = '';
        try {
          const updated = this.isDemo
            ? normalizeOptions(options)
            : await repository.writeOptions(options, this.session.user.id);
          if (generation !== dataGeneration) return;
          this.options = updated;
          this.notify('選択肢を保存しました。');
        } catch (error) {
          if (generation === dataGeneration)
            this.settingsError = errorMessage(error);
        } finally {
          this.saving = false;
        }
      },
      async savePhoneLines(phoneLines) {
        if (this.saving || this.loading || this.loadError) return;
        const generation = dataGeneration;
        this.saving = true;
        try {
          const updated = this.isDemo
            ? phoneLines
            : await repository.writePhoneLines(phoneLines, this.session.user.id);
          if (generation !== dataGeneration) return;
          this.phoneLines = updated;
          this.notify('電話番号を保存しました。');
        } catch (error) {
          if (generation === dataGeneration)
            this.notify(errorMessage(error), 'error');
        } finally {
          this.saving = false;
        }
      },
      async changePassword({ currentPassword, password }) {
        if (this.isDemo || this.passwordSaving) return;
        this.passwordSaving = true;
        this.passwordError = '';
        try {
          await auth.updatePassword(currentPassword, password);
          this.passwordChanged += 1;
          this.notify('ログインパスワードを変更しました。');
        } catch (error) {
          this.passwordError = errorMessage(error);
        } finally {
          this.passwordSaving = false;
        }
      },
      async copyText(value) {
        try {
          await navigator.clipboard.writeText(value);
          this.notify('ログインIDをコピーしました。');
        } catch {
          this.notify(
            'コピーできませんでした。文字を選択してコピーしてください。',
            'error',
          );
        }
      },
    },
  });
  app.config.errorHandler = (error) => {
    console.error(error);
    screenLoadError.value = true;
  };
  app.mount('#app');
  document.getElementById('boot-status').hidden = true;
} catch (error) {
  console.error(error);
  document.getElementById('boot-status').textContent = error.message;
}
