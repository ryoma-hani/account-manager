-- ソーシャルログイン利用先の開閉状態を登録ごとに保存する。
begin;

create table if not exists public.account_disclosure_preferences (
  account_id uuid primary key,
  user_id uuid not null default auth.uid(),
  social_services_open boolean not null,
  foreign key (user_id, account_id) references public.accounts (user_id, id) on delete cascade
);

alter table public.account_disclosure_preferences enable row level security;
-- accounts の所有者制限とMFA制限を参照先にも適用する。
do $policy$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'account_disclosure_preferences'
      and policyname = 'disclosure_preferences_own'
  ) then
    create policy disclosure_preferences_own on public.account_disclosure_preferences
    for all to authenticated
    using (
      user_id = (select auth.uid())
      and exists (select 1 from public.accounts where id = account_id)
    )
    with check (
      user_id = (select auth.uid())
      and exists (select 1 from public.accounts where id = account_id)
    );
  end if;
end;
$policy$;

revoke all on table public.account_disclosure_preferences from public, anon, authenticated;
grant select, insert, update on table public.account_disclosure_preferences to authenticated;

notify pgrst, 'reload schema';
commit;
