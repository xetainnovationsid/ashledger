-- AI photo description: job queue + suggestions. Idempotent.
--
-- AI is assistive only. A suggestion describes what is visible in one photo; it never carries a damage
-- level, a percentage or a rupiah value, and it never touches komponen_kerugian. The officer reviews each
-- suggestion (diterima / diubah / ditolak) and that review is audited.
-- The worker runs server-side with the service role. Clients can only read, and review their own records.
-- A failed or missing AI run must never block recording, submitting or validating a record.

create table if not exists ai_job (
  id uuid primary key default gen_random_uuid(),
  foto_id uuid not null references foto_bukti(id) on delete cascade,
  kejadian_id uuid not null references kejadian(id) on delete cascade,
  jenis text not null default 'deskripsi_foto' check (jenis in ('deskripsi_foto')),
  status text not null default 'menunggu' check (status in ('menunggu','berjalan','selesai','gagal','dilewati')),
  percobaan int not null default 0 check (percobaan >= 0),
  alasan text,
  dijadwalkan_pada timestamptz not null default now(),
  dimulai_pada timestamptz,
  selesai_pada timestamptz,
  created_at timestamptz not null default now()
);
-- One job per photo and kind: enqueueing again (retry of a sync, duplicate event) is a no-op.
create unique index if not exists ai_job_foto_jenis_uk on ai_job (foto_id, jenis);
create index if not exists ai_job_antrean_idx on ai_job (status, dijadwalkan_pada);
create index if not exists ai_job_kejadian_idx on ai_job (kejadian_id);

create table if not exists ai_saran (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references ai_job(id) on delete cascade,
  foto_id uuid not null references foto_bukti(id) on delete cascade,
  kejadian_id uuid not null references kejadian(id) on delete cascade,
  model text not null,
  prompt_versi text not null,
  hasil jsonb not null,
  dibuat_pada timestamptz not null default now(),
  keputusan text not null default 'belum_ditinjau' check (keputusan in ('belum_ditinjau','diterima','diubah','ditolak')),
  hasil_petugas jsonb,
  ditinjau_oleh uuid references profiles(id),
  ditinjau_pada timestamptz,
  -- A suggestion is a description only. Guard against a prompt or model change leaking a level or a value.
  constraint ai_saran_hanya_deskripsi check (
    not (hasil ?| array['tingkat','persen','nilai','nilai_min','nilai_max','nilai_final','rupiah'])),
  constraint ai_saran_tinjauan_lengkap check (
    (keputusan = 'belum_ditinjau' and ditinjau_oleh is null and ditinjau_pada is null)
    or (keputusan <> 'belum_ditinjau' and ditinjau_pada is not null)),
  constraint ai_saran_diubah_punya_hasil check (keputusan <> 'diubah' or hasil_petugas is not null)
);
create index if not exists ai_saran_kejadian_idx on ai_saran (kejadian_id);
create index if not exists ai_saran_foto_idx on ai_saran (foto_id);

-- ---------------------------------------------------------------- enqueue on photo insert
create or replace function ai_antrekan_foto() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into ai_job (foto_id, kejadian_id) values (new.id, new.kejadian_id)
  on conflict (foto_id, jenis) do nothing;
  return null;
end $$;

drop trigger if exists ai_antrekan_foto_trg on foto_bukti;
create trigger ai_antrekan_foto_trg after insert on foto_bukti
  for each row execute function ai_antrekan_foto();

-- ---------------------------------------------------------------- review guard
-- Whoever reviews is whoever is signed in, and when is now: the client cannot choose either.
create or replace function ai_saran_tinjau_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    new.ditinjau_oleh := case when new.keputusan = 'belum_ditinjau' then null else auth.uid() end;
    new.ditinjau_pada := case when new.keputusan = 'belum_ditinjau' then null else now() end;
    if new.keputusan <> 'diubah' then new.hasil_petugas := null; end if;
  end if;
  return new;
end $$;

drop trigger if exists ai_saran_tinjau_guard_trg on ai_saran;
create trigger ai_saran_tinjau_guard_trg before update on ai_saran
  for each row execute function ai_saran_tinjau_guard();

drop trigger if exists audit_ai_saran_trg on ai_saran;
create trigger audit_ai_saran_trg after insert or update or delete on ai_saran
  for each row execute function audit_row();

-- ---------------------------------------------------------------- worker claim (service role only)
-- Takes up to p_limit due jobs, skipping rows other workers hold. A job stuck in 'berjalan' for 10 minutes
-- (worker crashed) is picked up again. After 3 attempts the job is marked 'gagal' and left alone.
create or replace function ai_klaim_job(p_limit int default 5) returns setof ai_job
language plpgsql security definer set search_path = public as $$
begin
  update ai_job
     set status = 'gagal', alasan = coalesce(alasan, 'melebihi batas percobaan'), selesai_pada = now()
   where percobaan >= 3
     and (status = 'menunggu' or (status = 'berjalan' and dimulai_pada < now() - interval '10 minutes'));

  return query
  with pilih as (
    select id from ai_job
     where (status = 'menunggu' and dijadwalkan_pada <= now())
        or (status = 'berjalan' and dimulai_pada < now() - interval '10 minutes')
     order by dijadwalkan_pada
     for update skip locked
     limit greatest(p_limit, 0))
  update ai_job j
     set status = 'berjalan', percobaan = j.percobaan + 1, dimulai_pada = now()
    from pilih where j.id = pilih.id
  returning j.*;
end $$;

revoke all on function ai_klaim_job(int) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function ai_klaim_job(int) to service_role;
  end if;
end $$;

-- ---------------------------------------------------------------- RLS + grants
alter table ai_job enable row level security;
alter table ai_saran enable row level security;

-- Read: whoever can see the record. Write: the worker (service role, bypasses RLS) and the officer's review.
drop policy if exists ai_job_select on ai_job;
create policy ai_job_select on ai_job for select to authenticated using (kejadian_dapat_dilihat(kejadian_id));
drop policy if exists ai_saran_select on ai_saran;
create policy ai_saran_select on ai_saran for select to authenticated using (kejadian_dapat_dilihat(kejadian_id));
drop policy if exists ai_saran_tinjau on ai_saran;
create policy ai_saran_tinjau on ai_saran for update to authenticated
  using (kejadian_dapat_diubah(kejadian_id)) with check (kejadian_dapat_diubah(kejadian_id));

-- Explicit grants, so the schema behaves the same inside and outside Supabase: read, plus the two review columns.
revoke all on ai_job, ai_saran from anon;
revoke all on ai_job, ai_saran from authenticated;
grant select on ai_job, ai_saran to authenticated;
grant update (keputusan, hasil_petugas) on ai_saran to authenticated;
