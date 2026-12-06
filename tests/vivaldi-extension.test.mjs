import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

test('JR九州のログインID欄から選択範囲だけを取り込み、パスワード欄を除外する', async () => {
  const source = await readFile(new URL('../vivaldi-extension/background.js', import.meta.url), 'utf8');
  const event = { addListener() {} };
  class Input {}
  const document = { activeElement: new Input() };
  const readSelection = vm.runInNewContext(source + '\nselectedLoginId;', {
    document,
    HTMLInputElement: Input,
    chrome: { action: { onClicked: event }, runtime: { onMessage: event }, tabs: { onRemoved: event } },
  });
  Object.assign(document.activeElement, {
    id: 'loginId', name: 'loginId', type: 'text', autocomplete: '',
    value: 'xsample@example.comx', selectionStart: 1, selectionEnd: 19,
  });
  assert.equal(readSelection(), 'sample@example.com');
  document.activeElement.selectionEnd = 1;
  assert.equal(readSelection(), '');

  Object.defineProperty(document.activeElement, 'value', {
    get() { assert.fail('対象外の入力欄の値を読み取ろうとしました'); },
  });
  for (const field of [
    { type: 'password', id: 'loginId', autocomplete: '' },
    { type: 'text', id: 'password', autocomplete: '' },
    { type: 'text', id: 'loginId', autocomplete: 'section-login one-time-code' },
  ]) {
    Object.assign(document.activeElement, field, { name: field.id, selectionEnd: 19 });
    assert.equal(readSelection(), '');
  }
});
