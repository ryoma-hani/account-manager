-- 既存の台帳にApp Store掲載ページのURLを保存する欄を追加する。
begin;
alter table public.accounts
  add column if not exists app_store_url text not null default ''
  constraint accounts_app_store_url_check check (
    app_store_url = '' or app_store_url ~ '^https://apps[.]apple[.]com/[a-z]{2}/app/id[1-9][0-9]{0,17}$'
  );
notify pgrst, 'reload schema';
commit;
