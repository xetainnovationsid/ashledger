-- Value before the incident per component, and a note for indirect losses. Idempotent.
--  * nilai_sebelum_kejadian: value of the component before the incident (computed by the app, or entered
--    manually when a document or independent appraiser gives a better figure; nilai_sebelum_manual marks that).
--    Asset saved = nilai_sebelum_kejadian - loss; it is derived, never typed in.
--  * catatan_kerugian_tidak_langsung: indirect losses (e.g. business interruption) are only NOTED here.
--    They are deliberately not part of any total.
alter table komponen_kerugian add column if not exists nilai_sebelum_kejadian bigint;
alter table komponen_kerugian add column if not exists nilai_sebelum_manual boolean not null default false;

do $$ begin
  alter table komponen_kerugian add constraint komponen_nilai_sebelum_tidak_negatif
    check (nilai_sebelum_kejadian is null or nilai_sebelum_kejadian >= 0);
exception when duplicate_object then null; end $$;

alter table kejadian add column if not exists catatan_kerugian_tidak_langsung text not null default '';

comment on column kejadian.nilai_aset_diselamatkan is
  'Derived: sum over components of (nilai_sebelum_kejadian - loss). Cached when the incident is submitted; older records may hold a manually entered value.';
