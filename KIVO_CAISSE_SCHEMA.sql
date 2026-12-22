-- ============================================================================
-- KIVO CAISSE — Schéma Supabase (socle multi-entreprises + tickets séparés)
-- ----------------------------------------------------------------------------
-- À exécuter dans Supabase → SQL Editor, APRÈS :
--   1. ROLE_PERMISSIONS_SECURITY_FIX.sql
--   2. TEAM_WORKSPACE_FIX.sql
--
-- Principe :
--   - KIVO Caisse possède ses PROPRES tables (caisse_*) : les tickets de caisse
--     ne sont jamais stockés dans `documents` (factures / devis).
--   - Aucune table existante (documents, clients, catalog, business_settings,
--     team_members) n'est modifiée ni vidée.
--   - Chaque ligne appartient à un espace (`user_id` = propriétaire du compte,
--     ou de l'entreprise pour un collaborateur autorisé).
--   - `data` (jsonb) contient l'entité complète : entreprises, établissements,
--     caisses, produits, sessions, ventes/tickets, retours, mouvements.
--   - RLS : le propriétaire ET les collaborateurs actifs ayant la permission
--     `caisse` peuvent lire/écrire ; les autres membres sont bloqués côté serveur.
--
-- Sans ce script, KIVO Caisse fonctionne en mode local (localStorage).
-- Le script est idempotent : réexécutable sans perte de données.
-- ============================================================================

-- 1) Permission collaborateur `caisse` (côté serveur)
UPDATE public.team_members
SET permissions = COALESCE(permissions, '{}'::jsonb) || jsonb_build_object('caisse', COALESCE((permissions->>'caisse')::boolean, false))
WHERE permissions IS NOT NULL
  AND NOT (permissions ? 'caisse');

-- 1 bis) Le helper de permission granulaire connaît aussi `caisse` (false par défaut)
CREATE OR REPLACE FUNCTION public.kivo_member_has_permission(owner_uuid uuid, perm_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.team_members tm
    WHERE tm.user_id = owner_uuid
      AND tm.member_user_id = auth.uid()
      AND tm.status = 'active'
      AND (
        tm.permissions IS NULL
        OR (
          CASE perm_key
            WHEN 'invoices'  THEN COALESCE((tm.permissions->>'invoices')::boolean, true)
            WHEN 'quotes'    THEN COALESCE((tm.permissions->>'quotes')::boolean, true)
            WHEN 'clients'   THEN COALESCE((tm.permissions->>'clients')::boolean, true)
            WHEN 'analytics' THEN COALESCE((tm.permissions->>'analytics')::boolean, true)
            WHEN 'services'  THEN COALESCE((tm.permissions->>'services')::boolean, true)
            WHEN 'catalog'   THEN COALESCE((tm.permissions->>'catalog')::boolean, false)
            WHEN 'ai'        THEN COALESCE((tm.permissions->>'ai')::boolean, false)
            WHEN 'caisse'    THEN COALESCE((tm.permissions->>'caisse')::boolean, false)
            ELSE false
          END
        )
      )
  );
$$;

GRANT EXECUTE ON FUNCTION public.kivo_member_has_permission(uuid, text) TO authenticated;

-- 2) Tables KIVO Caisse (même structure : id, user_id, data jsonb, updated_at)
CREATE TABLE IF NOT EXISTS public.caisse_companies (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.caisse_establishments (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.caisse_registers (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.caisse_products (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.caisse_sessions (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.caisse_sales (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.caisse_returns (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.caisse_movements (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.caisse_settings (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3) Index utiles
CREATE INDEX IF NOT EXISTS idx_caisse_companies_user ON public.caisse_companies(user_id);
CREATE INDEX IF NOT EXISTS idx_caisse_establishments_user ON public.caisse_establishments(user_id);
CREATE INDEX IF NOT EXISTS idx_caisse_registers_user ON public.caisse_registers(user_id);
CREATE INDEX IF NOT EXISTS idx_caisse_products_user ON public.caisse_products(user_id);
CREATE INDEX IF NOT EXISTS idx_caisse_sessions_user ON public.caisse_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_caisse_sales_user ON public.caisse_sales(user_id);
CREATE INDEX IF NOT EXISTS idx_caisse_returns_user ON public.caisse_returns(user_id);
CREATE INDEX IF NOT EXISTS idx_caisse_movements_user ON public.caisse_movements(user_id);
CREATE INDEX IF NOT EXISTS idx_caisse_settings_user ON public.caisse_settings(user_id);

-- 4) Fonction d'accès : propriétaire de l'espace OU collaborateur actif avec permission `caisse`
CREATE OR REPLACE FUNCTION public.kivo_caisse_can_access(target_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    target_user = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.user_id = target_user
        AND tm.member_user_id = auth.uid()
        AND tm.status = 'active'
        AND COALESCE((tm.permissions->>'caisse')::boolean, false) = true
    );
$$;

GRANT EXECUTE ON FUNCTION public.kivo_caisse_can_access(uuid) TO authenticated;

-- 5) RLS + politiques + droits pour les 9 tables caisse_*
DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'caisse_companies', 'caisse_establishments', 'caisse_registers',
    'caisse_products', 'caisse_sessions', 'caisse_sales',
    'caisse_returns', 'caisse_movements', 'caisse_settings'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_select', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_insert', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_update', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_delete', t);

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.kivo_caisse_can_access(user_id));',
      t || '_select', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.kivo_caisse_can_access(user_id));',
      t || '_insert', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (public.kivo_caisse_can_access(user_id)) WITH CHECK (public.kivo_caisse_can_access(user_id));',
      t || '_update', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (public.kivo_caisse_can_access(user_id));',
      t || '_delete', t
    );

    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', t);
  END LOOP;
END $$;

-- ============================================================================
-- Fin. Vérification rapide :
--   SELECT table_name FROM information_schema.tables
--   WHERE table_schema = 'public' AND table_name LIKE 'caisse_%';
-- ============================================================================
