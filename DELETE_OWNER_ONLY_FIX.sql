-- ============================================================================
-- KIVO MATIQUE — Suppression des documents réservée au propriétaire
--
-- Objectif : SEUL le propriétaire d'une entreprise peut supprimer une facture,
-- un devis ou un brouillon de son espace. Un membre d'équipe ne peut plus
-- supprimer les documents de l'entreprise (il peut les créer et les modifier).
--
-- À exécuter dans Supabase → SQL Editor, une seule fois.
-- Idempotent (la politique existante est recréée).
-- ============================================================================

DROP POLICY IF EXISTS "kivo_documents_workspace_delete" ON public.documents;

CREATE POLICY "kivo_documents_workspace_delete"
  ON public.documents FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Vérification après exécution :
--   SELECT polname, cmd, qual FROM pg_policies
--    WHERE tablename = 'documents' AND cmd = 'DELETE';
