-- ============================================================
-- KIVO MATIQUE — Sièges supplémentaires payés par SasPay
-- À exécuter UNE FOIS dans Supabase : Dashboard → SQL Editor
-- Projet : fzdtdfymvhydtoyqpdxd
-- ============================================================
-- Idempotent : peut être relancé sans risque.
--
-- 1) La colonne extra_seats stocke les sièges Business achetés en plus
--    des 5 inclus. Sans elle, un paiement de siège encaissé ne pourrait
--    pas être enregistré.
-- 2) La table subscription_payments doit accepter plan = 'Seat'
--    (achat d'un siège) en plus de 'Pro'/'Business'. On retire donc les
--    éventuelles contraintes CHECK, comme dans PAYMENTS_DB_FIX.sql.
-- ============================================================

alter table public.business_settings
  add column if not exists extra_seats integer not null default 0;

-- Retire les contraintes CHECK de subscription_payments (idempotent).
do $$
declare
  r record;
begin
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.subscription_payments'::regclass
      and contype = 'c'
  loop
    execute format('alter table public.subscription_payments drop constraint %I', r.conname);
  end loop;
end $$;

-- Vérification rapide
select column_name, data_type, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'business_settings'
  and column_name = 'extra_seats';
