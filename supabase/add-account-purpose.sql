-- 用途とメモを別々に保存する。既存行の用途は空欄で開始する。
begin;

alter table public.accounts
  add column if not exists purpose_type text not null default ''
    check (char_length(purpose_type) <= 100),
  add column if not exists purpose_description text not null default ''
    check (char_length(purpose_description) <= 5000);

notify pgrst, 'reload schema';
commit;
