-- ============================================================================
-- KIVO MATIQUE — Espace de travail partagé (Business)
--
-- Objectif : un membre actif d'une équipe Business doit pouvoir lire et écrire
-- les données de l'espace du propriétaire (documents, clients, catalogue,
-- activités), sans pouvoir modifier l'abonnement ni les paramètres entreprise.
--
-- À exécuter dans Supabase → SQL Editor, une seule fois.
-- Le script est idempotent (les politiques KIVO sont recréées).
-- ============================================================================

-- 1) Helper : l'utilisateur connecté est-il un membre actif de cet espace ?
CREATE OR REPLACE FUNCTION public.kivo_is_active_team_member_of(owner_uuid uuid)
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
  );
$$;

GRANT EXECUTE ON FUNCTION public.kivo_is_active_team_member_of(uuid) TO authenticated;

-- 2) Documents : lecture + écriture par le propriétaire et ses membres actifs
DROP POLICY IF EXISTS "kivo_documents_workspace_select" ON public.documents;
CREATE POLICY "kivo_documents_workspace_select"
  ON public.documents FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_documents_workspace_insert" ON public.documents;
CREATE POLICY "kivo_documents_workspace_insert"
  ON public.documents FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_documents_workspace_update" ON public.documents;
CREATE POLICY "kivo_documents_workspace_update"
  ON public.documents FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id))
  WITH CHECK (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_documents_workspace_delete" ON public.documents;
CREATE POLICY "kivo_documents_workspace_delete"
  ON public.documents FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

-- 3) Clients
DROP POLICY IF EXISTS "kivo_clients_workspace_select" ON public.clients;
CREATE POLICY "kivo_clients_workspace_select"
  ON public.clients FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_clients_workspace_insert" ON public.clients;
CREATE POLICY "kivo_clients_workspace_insert"
  ON public.clients FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_clients_workspace_update" ON public.clients;
CREATE POLICY "kivo_clients_workspace_update"
  ON public.clients FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id))
  WITH CHECK (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_clients_workspace_delete" ON public.clients;
CREATE POLICY "kivo_clients_workspace_delete"
  ON public.clients FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

-- 4) Catalogue / prestations
DROP POLICY IF EXISTS "kivo_catalog_workspace_select" ON public.catalog;
CREATE POLICY "kivo_catalog_workspace_select"
  ON public.catalog FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_catalog_workspace_insert" ON public.catalog;
CREATE POLICY "kivo_catalog_workspace_insert"
  ON public.catalog FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_catalog_workspace_update" ON public.catalog;
CREATE POLICY "kivo_catalog_workspace_update"
  ON public.catalog FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id))
  WITH CHECK (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_catalog_workspace_delete" ON public.catalog;
CREATE POLICY "kivo_catalog_workspace_delete"
  ON public.catalog FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

-- 5) Activités (journal partagé)
DROP POLICY IF EXISTS "kivo_activities_workspace_select" ON public.activities;
CREATE POLICY "kivo_activities_workspace_select"
  ON public.activities FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

DROP POLICY IF EXISTS "kivo_activities_workspace_insert" ON public.activities;
CREATE POLICY "kivo_activities_workspace_insert"
  ON public.activities FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.kivo_is_active_team_member_of(user_id));

-- 6) business_settings : PAS d'accès élargi pour les membres.
--    Les membres reçoivent uniquement une projection non sensible via
--    /api/team/me (service role). Cela évite d'exposer les secrets de
--    paiement / paramètres bancaires de l'entreprise au navigateur du membre.
--    La politique existante (propriétaire uniquement) reste en place.

-- 7) team_members : un membre peut lire sa propre ligne
DROP POLICY IF EXISTS "kivo_team_members_self_select" ON public.team_members;
CREATE POLICY "kivo_team_members_self_select"
  ON public.team_members FOR SELECT TO authenticated
  USING (member_user_id = auth.uid() OR user_id = auth.uid());

-- ============================================================================
-- Vérification rapide après exécution :
--   SELECT proname FROM pg_proc WHERE proname = 'kivo_is_active_team_member_of';
--   SELECT policyname FROM pg_policies
--    WHERE policyname LIKE 'kivo_%workspace%' ORDER BY policyname;
-- ============================================================================
