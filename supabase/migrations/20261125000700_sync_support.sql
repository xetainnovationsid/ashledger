-- Support for offline-first sync. Idempotent.
-- meta: client-only fields of an incident (quick-estimate flag, assessor name, frozen result snapshot).
alter table kejadian add column if not exists meta jsonb not null default '{}'::jsonb;

-- Readable validator name next to the validator id (officers cannot read other users' profiles under RLS).
alter table komponen_kerugian add column if not exists validator_nama text;

create or replace function komponen_validator_nama() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.validator is null then
    new.validator_nama := null;
  elsif tg_op = 'INSERT' or new.validator is distinct from old.validator then
    select nama into new.validator_nama from profiles where id = new.validator;
  end if;
  return new;
end $$;

drop trigger if exists komponen_validator_nama_trg on komponen_kerugian;
create trigger komponen_validator_nama_trg before insert or update on komponen_kerugian
  for each row execute function komponen_validator_nama();
