-- ============================================================
-- KIVO MATIQUE — Multi-entreprises (Facturation)
-- Projet Supabase : fzdtdfymvhydtoyqpdxd
-- À exécuter UNE FOIS dans Supabase : Dashboard > SQL Editor
-- Idempotent : peut être relancé sans risque.
-- ============================================================
-- Objectif :
--   * Chaque facture, devis, client et article de catalogue appartient à une
--     entreprise via `company_id` (NULL = entreprise principale historique).
--   * Les profils / réglages des entreprises secondaires (nom, coordonnées,
--     mentions légales, logo, numérotation, moyens de paiement, modèles...)
--     sont stockés dans `business_settings.extra_companies` (jsonb), clé =
--     identifiant d'entreprise. La ligne business_settings existante reste
--     celle de l'entreprise principale ET des champs globaux du compte
--     (abonnement / forfait / langue / onboarding).
--   * Les données existantes ne sont PAS modifiées : toutes les lignes
--     actuelles ont company_id = NULL et restent donc dans l'entreprise
--     principale, sans migration destructive.
--   * Les policies RLS existantes (basées sur user_id) continuent de
--     fonctionner : elles restreignent l'accès par compte, pas par entreprise.
-- ============================================================

-- 1) Colonne company_id sur les tables métier --------------------------------
alter table if exists public.documents
  add column if not exists company_id uuid;

alter table if exists public.clients
  add column if not exists company_id uuid;

alter table if exists public.catalog
  add column if not exists company_id uuid;

-- 2) Index de lecture par entreprise ----------------------------------------
create index if not exists idx_documents_company_id
  on public.documents (user_id, company_id);

create index if not exists idx_clients_company_id
  on public.clients (user_id, company_id);

create index if not exists idx_catalog_company_id
  on public.catalog (user_id, company_id);

-- 3) Profils / réglages des entreprises secondaires --------------------------
alter table if exists public.business_settings
  add column if not exists extra_companies jsonb not null default '{}'::jsonb;

comment on column public.documents.company_id is
  'Entreprise propriétaire (NULL = entreprise principale / données historiques).';
comment on column public.clients.company_id is
  'Entreprise propriétaire (NULL = entreprise principale / données historiques).';
comment on column public.catalog.company_id is
  'Entreprise propriétaire (NULL = entreprise principale / données historiques).';
comment on column public.business_settings.extra_companies is
  'Profils et réglages des entreprises secondaires (clé = companyId), gérés par KIVO Facturation.';

-- 4) Vérification (facultatif, lecture seule) --------------------------------
-- select table_name, column_name, data_type
-- from information_schema.columns
-- where table_schema = 'public'
--   and ( (table_name in ('documents','clients','catalog') and column_name = 'company_id')
--      or (table_name = 'business_settings' and column_name = 'extra_companies') );
