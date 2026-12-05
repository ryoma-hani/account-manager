const ledgerUrl = 'https://ryoma-hani.github.io/account-manager/?draft=vivaldi';
const draftLifetime = 60_000;

function selectedLoginId() {
  // ページに表示されている選択文字だけを取得する。
  const selection = window.getSelection();
  if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) return '';
  const range = selection.getRangeAt(0);
  const container = range.commonAncestorContainer;
  const element = container.nodeType === Node.ELEMENT_NODE ? container : container.parentElement;
  if (element?.closest('input, textarea, [contenteditable]') ||
      document.activeElement?.matches('input, textarea, [contenteditable]')) return '';
  const text = selection.toString().trim();
  return text.length <= 500 && !/[\x00-\x1f\x7f]/.test(text) ? text : '';
}

async function openDraft(tab) {
  const source = new URL(tab.url);
  if (!['http:', 'https:'].includes(source.protocol) || source.username || source.password)
    throw new Error('Unsupported page');

  let loginId = '';
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: selectedLoginId,
    });
    loginId = result?.result ?? '';
  } catch {
    // ブラウザの制限で選択文字を読めないページも、サイト情報は引き継ぐ。
  }

  const draftTab = await chrome.tabs.create({ url: 'about:blank' });
  const key = String(draftTab.id);
  try {
    await chrome.storage.session.set({
      [key]: { sourceOrigin: source.origin, loginId, expiresAt: Date.now() + draftLifetime },
    });
    await chrome.tabs.update(draftTab.id, { url: ledgerUrl });
  } catch (error) {
    await Promise.allSettled([chrome.storage.session.remove(key), chrome.tabs.remove(draftTab.id)]);
    throw error;
  }
}

chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' });
    await chrome.action.setTitle({ tabId: tab.id, title: '台帳に追加' });
    await openDraft(tab);
  } catch {
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
    await chrome.action.setTitle({ tabId: tab.id, title: '台帳に追加できませんでした。サービスのページで押し直してください。' });
  }
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'take-ledger-draft' || sender.frameId !== 0 ||
      sender.url !== ledgerUrl || !sender.tab?.id) return;
  const key = String(sender.tab.id);
  async function takeDraft() {
    const { [key]: draft } = await chrome.storage.session.get(key);
    await chrome.storage.session.remove(key);
    if (!draft || draft.expiresAt <= Date.now()) return null;
    return { sourceOrigin: draft.sourceOrigin, loginId: draft.loginId };
  }
  takeDraft().then(respond, () => respond(null));
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session.remove(String(tabId)).catch(() => {});
});
