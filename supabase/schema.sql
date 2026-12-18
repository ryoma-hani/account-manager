-- SupabaseのSQL Editorで全文を実行してください。
-- 既存の台帳データを削除せず、同じ内容を再実行できます。
begin;

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  service_name text not null check (char_length(btrim(service_name)) between 1 and 200),
  login_url text not null default '' check (char_length(login_url) <= 2048 and (login_url = '' or login_url ~* '^https?://')),
  has_mobile_app boolean not null default false,
  is_app_only boolean not null default false constraint accounts_app_only_access
    check (not is_app_only or (has_mobile_app is true and login_url = '')),
  login_id text not null default '' check (char_length(login_id) <= 500),
  registered_email text not null default '' check (char_length(registered_email) <= 320),
  storage_location text not null default '' check (char_length(storage_location) <= 100),
  passkey_location text not null default '' check (char_length(passkey_location) <= 100),
  storage_item text not null default '' check (char_length(storage_item) <= 500),
  two_factor text not null default '' check (char_length(two_factor) <= 100),
  category text not null default '' check (char_length(category) <= 100),
  purpose_type text not null default '' check (char_length(purpose_type) <= 100),
  purpose_description text not null default '' check (char_length(purpose_description) <= 5000),
  status text not null default '利用中' check (char_length(status) <= 100),
  billing text not null default '無料' check (char_length(billing) <= 100),
  last_reviewed_on date,
  notes text not null default '' check (char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.accounts
  add column if not exists registered_phone_carrier text not null default ''
    constraint accounts_registered_phone_carrier_length check (char_length(registered_phone_carrier) <= 40),
  add column if not exists registered_phone_number text not null default ''
    constraint accounts_registered_phone_number_length check (char_length(registered_phone_number) <= 30);

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.accounts'::regclass and conname = 'accounts_registered_phone_pair') then
    alter table public.accounts add constraint accounts_registered_phone_pair check (
      (registered_phone_carrier = '' and registered_phone_number = '') or (
        char_length(btrim(registered_phone_carrier)) > 0
        and regexp_replace(registered_phone_number, '[[:space:]-]', '', 'g') ~ '^0[0-9]{9,10}$'
      )
    );
  end if;
end;
$$;

create index if not exists accounts_owner_created_idx on public.accounts (user_id, created_at desc, id);

alter table public.accounts
  add column if not exists app_store_url text not null default ''
  constraint accounts_app_store_url_check check (
    app_store_url = '' or app_store_url ~ '^https://apps[.]apple[.]com/[a-z]{2}/app/id[1-9][0-9]{0,17}$'
  );

alter table public.accounts
  add column if not exists app_store_icon_url text not null default ''
  constraint accounts_app_store_icon_url_check check (
    app_store_icon_url = '' or (
      app_store_url <> ''
      and char_length(app_store_icon_url) <= 2048
      and app_store_icon_url ~ '^https://is[0-9]+-ssl[.]mzstatic[.]com/image/thumb/[^?#]+$'
    )
  );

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

create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  options jsonb not null default '{}'::jsonb check (jsonb_typeof(options) = 'object'),
  updated_at timestamptz not null default now()
);

create or replace function public.set_ledger_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_ledger_updated_at() from public, anon, authenticated;

drop trigger if exists accounts_updated_at on public.accounts;
create trigger accounts_updated_at before update on public.accounts
for each row execute function public.set_ledger_updated_at();

drop trigger if exists user_settings_updated_at on public.user_settings;
create trigger user_settings_updated_at before update on public.user_settings
for each row execute function public.set_ledger_updated_at();

-- 自動RLSがOFFでも、必要なテーブルには明示的に設定します。
alter table public.accounts enable row level security;
alter table public.user_settings enable row level security;

drop policy if exists accounts_select_own on public.accounts;
create policy accounts_select_own on public.accounts for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists accounts_insert_own on public.accounts;
create policy accounts_insert_own on public.accounts for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists accounts_update_own on public.accounts;
create policy accounts_update_own on public.accounts for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists accounts_delete_own on public.accounts;
create policy accounts_delete_own on public.accounts for delete to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists settings_select_own on public.user_settings;
create policy settings_select_own on public.user_settings for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists settings_insert_own on public.user_settings;
create policy settings_insert_own on public.user_settings for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists settings_update_own on public.user_settings;
create policy settings_update_own on public.user_settings for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists settings_delete_own on public.user_settings;
create policy settings_delete_own on public.user_settings for delete to authenticated
using ((select auth.uid()) = user_id);

-- 「Automatically expose new tables」がOFFでも動くよう、必要な権限だけ付けます。
revoke all on table public.accounts, public.user_settings from public, anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.accounts, public.user_settings to authenticated;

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

commit;
