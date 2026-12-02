-- ソーシャルログインを未確認・なし・ありで記録する。既存行は未確認。
begin;
alter table public.accounts
  add column if not exists uses_social_login boolean,
  add column if not exists social_login_account_id uuid;
create unique index if not exists accounts_owner_id_idx on public.accounts (user_id, id);
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.accounts'::regclass and conname = 'accounts_social_login_owner_fk') then
    alter table public.accounts
      add constraint accounts_social_login_owner_fk foreign key (user_id, social_login_account_id)
        references public.accounts (user_id, id),
      add constraint accounts_social_login_check check (
        (uses_social_login is true) = (social_login_account_id is not null)
        and social_login_account_id is distinct from id
      );
  end if;
end;
$$;
notify pgrst, 'reload schema';
commit;
