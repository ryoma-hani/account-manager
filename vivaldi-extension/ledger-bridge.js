if (new URL(location.href).searchParams.get('draft') === 'vivaldi') {
  const origin = location.origin;
  const draft = chrome.runtime.sendMessage({ type: 'take-ledger-draft' }).catch(() => null);

  async function deliverDraft(event) {
    if (event.source !== window || event.origin !== origin ||
        event.data?.type !== 'account-manager:request-extension-draft') return;
    window.removeEventListener('message', deliverDraft);
    window.postMessage({ type: 'account-manager:extension-draft', draft: await draft }, origin);
  }

  window.addEventListener('message', deliverDraft);
}
