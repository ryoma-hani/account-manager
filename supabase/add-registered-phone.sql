-- アプリに登録した電話番号をSMS認証の設定とは独立して保存する。
begin;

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

notify pgrst, 'reload schema';
commit;
