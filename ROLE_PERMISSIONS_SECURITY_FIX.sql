-- ============================================================================
-- KIVO MATIQUE — Séparation stricte des rôles (Directeur vs Collaborateur)
--
-- Objectif :
--  1. Ajouter la colonne `permissions` (jsonb) sur `public.team_members`.
--  2. Empêcher STRICTEMENT un collaborateur de lire ou modifier `business_settings`
--     (nom de l'entreprise, logo, forfait, paramètres bancaires) via des
--     requêtes directes Supabase.
--  3. Réserver la gestion de `team_members` (INSERT/UPDATE/DELETE) et la
--     suppression de `documents` (DELETE) au propriétaire uniquement.
--  4. Fournir un helper SQL `kivo_member_has_permission(owner_uuid, perm_key)`
--     utilisable côté base pour vérifier les permissions granulaires.
--
-- À exécuter dans Supabase → SQL Editor. Script idempotent.
-- ============================================================================

-- 1) Colonne permissions sur team_members
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS permissions jsonb DEFAULT '{"invoices":true,"quotes":true,"clients":true,"analytics":true,"services":false,"catalog":false,"ai":false}'::jsonb;

-- 2) Helper : vérifier qu'un collaborateur actif dispose d'une permission précise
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
        -- Si la colonne permissions est absente ou null, appliquer les valeurs par défaut sûres
        tm.permissions IS NULL
        OR (
          CASE perm_key
            WHEN 'invoices'  THEN COALESCE((tm.permissions->>'invoices')::boolean, true)
            WHEN 'quotes'    THEN COALESCE((tm.permissions->>'quotes')::boolean, true)
            WHEN 'clients'   THEN COALESCE((tm.permissions->>'clients')::boolean, true)
            WHEN 'analytics' THEN COALESCE((tm.permissions->>'analytics')::boolean, true)
            WHEN 'services'  THEN COALESCE((tm.permissions->>'services')::boolean, false)
            WHEN 'catalog'   THEN COALESCE((tm.permissions->>'catalog')::boolean, false)
            WHEN 'ai'        THEN COALESCE((tm.permissions->>'ai')::boolean, false)
            ELSE false
          END
        )
      )
  );
$$;

GRANT EXECUTE ON FUNCTION public.kivo_member_has_permission(uuid, text) TO authenticated;

-- 3) business_settings : STRICTEMENT PROPRIÉTAIRE UNIQUEMENT
--    Supprime TOUTES les politiques existantes sur business_settings pour éviter
--    qu'une ancienne politique permissive laisse un collaborateur modifier
--    le nom de l'entreprise ou ses paramètres.
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'business_settings'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.business_settings', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "kivo_business_settings_owner_select"
  ON public.business_settings FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "kivo_business_settings_owner_insert"
  ON public.business_settings FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "kivo_business_settings_owner_update"
  ON public.business_settings FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "kivo_business_settings_owner_delete"
  ON public.business_settings FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- 4) team_members : lecture pour le propriétaire et le membre concerné,
--    écriture STRICTEMENT réservée au propriétaire.
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kivo_team_members_self_select" ON public.team_members;
CREATE POLICY "kivo_team_members_self_select"
  ON public.team_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR member_user_id = auth.uid());

DROP POLICY IF EXISTS "kivo_team_members_owner_insert" ON public.team_members;
CREATE POLICY "kivo_team_members_owner_insert"
  ON public.team_members FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "kivo_team_members_owner_update" ON public.team_members;
CREATE POLICY "kivo_team_members_owner_update"
  ON public.team_members FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "kivo_team_members_owner_delete" ON public.team_members;
CREATE POLICY "kivo_team_members_owner_delete"
  ON public.team_members FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- 5) documents : accès contrôlé par permission (factures / devis),
--    suppression STRICTEMENT réservée au propriétaire.
DROP POLICY IF EXISTS "kivo_documents_workspace_select" ON public.documents;
CREATE POLICY "kivo_documents_workspace_select"
  ON public.documents FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      (type = 'quote' AND public.kivo_member_has_permission(user_id, 'quotes'))
      OR (type <> 'quote' AND public.kivo_member_has_permission(user_id, 'invoices'))
    )
  );

DROP POLICY IF EXISTS "kivo_documents_workspace_insert" ON public.documents;
CREATE POLICY "kivo_documents_workspace_insert"
  ON public.documents FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    OR (
      (type = 'quote' AND public.kivo_member_has_permission(user_id, 'quotes'))
      OR (type <> 'quote' AND public.kivo_member_has_permission(user_id, 'invoices'))
    )
  );

DROP POLICY IF EXISTS "kivo_documents_workspace_update" ON public.documents;
CREATE POLICY "kivo_documents_workspace_update"
  ON public.documents FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      (type = 'quote' AND public.kivo_member_has_permission(user_id, 'quotes'))
      OR (type <> 'quote' AND public.kivo_member_has_permission(user_id, 'invoices'))
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    OR (
      (type = 'quote' AND public.kivo_member_has_permission(user_id, 'quotes'))
      OR (type <> 'quote' AND public.kivo_member_has_permission(user_id, 'invoices'))
    )
  );

DROP POLICY IF EXISTS "kivo_documents_workspace_delete" ON public.documents;
CREATE POLICY "kivo_documents_workspace_delete"
  ON public.documents FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- 6) clients : lecture/écriture selon permission `clients`, suppression propriétaire uniquement
DROP POLICY IF EXISTS "kivo_clients_workspace_select" ON public.clients;
CREATE POLICY "kivo_clients_workspace_select"
  ON public.clients FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.kivo_member_has_permission(user_id, 'clients'));

DROP POLICY IF EXISTS "kivo_clients_workspace_insert" ON public.clients;
CREATE POLICY "kivo_clients_workspace_insert"
  ON public.clients FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.kivo_member_has_permission(user_id, 'clients'));

DROP POLICY IF EXISTS "kivo_clients_workspace_update" ON public.clients;
CREATE POLICY "kivo_clients_workspace_update"
  ON public.clients FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.kivo_member_has_permission(user_id, 'clients'))
  WITH CHECK (user_id = auth.uid() OR public.kivo_member_has_permission(user_id, 'clients'));

DROP POLICY IF EXISTS "kivo_clients_workspace_delete" ON public.clients;
CREATE POLICY "kivo_clients_workspace_delete"
  ON public.clients FOR DELETE TO authenticated
  USING (user_id = auth.uid());
