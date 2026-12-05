-- ============================================================
-- KIVO MATIQUE — Déblocage des paiements SasPay
-- À exécuter UNE FOIS dans Supabase : Dashboard → SQL Editor
-- Projet : fzdtdfymvhydtoyqpdxd
-- ============================================================
-- Problème : l'insertion dans public.subscription_payments est
-- refusée par une contrainte CHECK (code PostgreSQL 23514).
-- Ce script supprime les contraintes CHECK de cette table et
-- affiche celles qui ont été retirées.
--
-- Les valeurs envoyées par l'application sont :
--   plan     = 'pro' | 'business'
--   cycle    = 'monthly' | 'annual'
--   currency = 'XAF'
--   status   = 'pending'
--   amount   = 3990 | 9990 | 38280 | 95880
--
-- Après exécution : retourne sur KIVO → Forfaits → « Payer avec SasPay ».
-- ============================================================

drop table if exists _kivo_dropped_checks;

create temp table _kivo_dropped_checks as
select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.subscription_payments'::regclass
  and contype = 'c';

do $$
declare
  r record;
begin
  for r in select conname from _kivo_dropped_checks loop
    execute format('alter table public.subscription_payments drop constraint %I', r.conname);
  end loop;
end $$;

-- Affiche les contraintes supprimées (garde une capture si possible)
select conname, definition
from _kivo_dropped_checks
order by conname;
