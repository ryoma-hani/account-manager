import * as ledger from './utils/ledger.js?v=17';
import * as appStore from './services/app-store.js?v=3';
import * as appStoreUrl from './utils/app-store-url.js?v=2';
import * as optionsConfig from './config/options.js?v=6';
import * as twoFactor from './utils/two-factor.js';
import * as storageLinksConfig from './config/storage-links.js?v=2';
import * as mobileAppLinks from './config/mobile-app-links.js?v=13';
import * as auth from './services/auth.js?v=2';

const base = new URL('../', import.meta.url);
const moduleCache = Object.assign(Object.create(null), {
  vue: window.Vue,
  [new URL('./utils/ledger.js', import.meta.url).href]: ledger,
  [new URL('./utils/app-store-url.js', import.meta.url).href]: appStoreUrl,
  [new URL('./services/app-store.js', import.meta.url).href]: appStore,
  [new URL('./utils/two-factor.js', import.meta.url).href]: twoFactor,
  [new URL('./config/options.js', import.meta.url).href]: optionsConfig,
  [new URL('./config/storage-links.js', import.meta.url).href]:
    storageLinksConfig,
  [new URL('./config/mobile-app-links.js', import.meta.url).href]: mobileAppLinks,
  [new URL('./services/auth.js', import.meta.url).href]: auth,
});

const options = {
  moduleCache,
  pathResolve({ refPath, relPath }) {
    if (relPath.toString() === 'vue') return 'vue';
    return new URL(relPath.toString(), refPath ? refPath.toString() : base)
      .href;
  },
  async getFile(url) {
    // 一時的な通信失敗で、開いている画面を作り直さずに済むよう一度取得し直す。
    let response = await fetch(url, { cache: 'no-cache' }).catch(() => null);
    if (!response || response.status >= 500) {
      response = await fetch(url, { cache: 'reload' });
    }
    if (!response.ok)
      throw new Error(
        `コンポーネントを取得できませんでした: ${response.status} ${url}`,
      );
    return {
      getContentData: (asBinary) =>
        asBinary ? response.arrayBuffer() : response.text(),
    };
  },
  addStyle(textContent) {
    const style = document.createElement('style');
    style.textContent = textContent;
    document.head.append(style);
  },
  log(type, ...args) {
    if (type === 'error' || type === 'warn') console[type](...args);
  },
};

export function loadSfc(path) {
  return window['vue3-sfc-loader'].loadModule(
    new URL(path, base).href,
    options,
  );
}
