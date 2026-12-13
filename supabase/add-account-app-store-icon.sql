-- 既存の台帳にApp StoreのアイコンURLを保存する欄を追加する。
begin;
alter table public.accounts
  add column if not exists app_store_icon_url text not null default ''
  constraint accounts_app_store_icon_url_check check (
    app_store_icon_url = '' or (
      app_store_url <> ''
      and char_length(app_store_icon_url) <= 2048
      and app_store_icon_url ~ '^https://is[0-9]+-ssl[.]mzstatic[.]com/image/thumb/[^?#]+$'
    )
  );
notify pgrst, 'reload schema';
commit;
