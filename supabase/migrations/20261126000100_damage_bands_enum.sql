-- Damage bands: new levels for tingkat_kerusakan. Idempotent.
-- Kept in its own file: a new enum value cannot be used in the same transaction that adds it.
-- 'sedang' and 'hangus_total' stay in the type so records tied to older reference versions remain valid.
alter type tingkat_kerusakan add value if not exists 'tidak_ada';
alter type tingkat_kerusakan add value if not exists 'terdampak';
alter type tingkat_kerusakan add value if not exists 'hancur';
