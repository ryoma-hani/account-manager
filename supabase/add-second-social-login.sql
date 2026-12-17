-- 既存のソーシャルログインを残し、任意の2つ目を追加する。
begin;
alter table public.accounts
  add column if not exists second_social_login_account_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.accounts'::regclass and conname = 'accounts_second_social_login_owner_fk') then
    alter table public.accounts
      add constraint accounts_second_social_login_owner_fk foreign key (user_id, second_social_login_account_id)
        references public.accounts (user_id, id),
      add constraint accounts_second_social_login_check check (
        second_social_login_account_id is null or (
          uses_social_login is true
          and social_login_account_id is not null
          and second_social_login_account_id is distinct from social_login_account_id
          and second_social_login_account_id is distinct from id
        )
      );
  end if;
end;
$$;

notify pgrst, 'reload schema';
commit;
