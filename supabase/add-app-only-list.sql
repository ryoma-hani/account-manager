-- add-mobile-app-availability.sql を適用した既存の台帳で実行する。
begin;
alter table public.accounts
  add column if not exists is_app_only boolean not null default false
  constraint accounts_app_only_access check (
    not is_app_only or (has_mobile_app is true and login_url = '')
  );
notify pgrst, 'reload schema';
commit;
