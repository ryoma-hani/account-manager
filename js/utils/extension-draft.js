import { findSiteByUrl } from '../config/site-catalog.js?v=5';
import { safeUrl } from './ledger.js?v=9';

export function extensionDraftValues(message) {
  if (typeof message?.sourceOrigin !== 'string') return null;
  const url = safeUrl(message.sourceOrigin);
  if (!url) return null;

  const source = new URL(url);
  const site = findSiteByUrl(source.origin);
  const loginId = typeof message.loginId === 'string' ? message.loginId.trim() : '';
  return {
    service_name: site?.name ?? source.hostname.replace(/^www\./, '').slice(0, 200),
    login_url: site?.url ?? source.origin + '/',
    login_id: loginId.length <= 500 && !/[\x00-\x1f\x7f]/.test(loginId) ? loginId : '',
  };
}

export async function readExtensionDraft() {
  const url = new URL(location.href);
  if (url.searchParams.get('draft') !== 'vivaldi') return { requested: false };

  const message = await new Promise((resolve) => {
    function finish(value) {
      clearTimeout(timeout);
      window.removeEventListener('message', receive);
      resolve(value);
    }
    function receive(event) {
      if (event.source === window && event.origin === url.origin &&
          event.data?.type === 'account-manager:extension-draft') finish(event.data.draft);
    }
    const timeout = setTimeout(() => finish(null), 4000);
    window.addEventListener('message', receive);
    window.postMessage({ type: 'account-manager:request-extension-draft' }, url.origin);
  });
  url.searchParams.delete('draft');
  history.replaceState(history.state, '', url);
  return { requested: true, values: extensionDraftValues(message) };
}
