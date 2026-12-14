-- Add sequential identity primary key `id` to statistik_bulanan while preserving the unique (tahun, bulan) key
-- so existing upserts (on conflict (tahun, bulan)) remain compatible.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'statistik_bulanan' and column_name = 'id'
  ) then
    alter table public.statistik_bulanan drop constraint if exists statistik_bulanan_pkey;
    alter table public.statistik_bulanan add column id bigint generated always as identity primary key;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.statistik_bulanan'::regclass
      and conname = 'statistik_bulanan_tahun_bulan_key'
  ) then
    alter table public.statistik_bulanan add constraint statistik_bulanan_tahun_bulan_key unique (tahun, bulan);
  end if;
end $$;
