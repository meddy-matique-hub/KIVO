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
-- 6) Tables dédiées Tickets, Config Externe & Abonnement Mensuel KIVO Caisse
-- ============================================================================

-- Tickets immuables (format texte / ESC-POS + numéro unique par poste)
CREATE TABLE IF NOT EXISTS public.caisse_tickets (
  id text PRIMARY KEY,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  sale_id text,
  register_id text,
  ticket_number text NOT NULL,
  raw_text text,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_caisse_tickets_user ON public.caisse_tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_caisse_tickets_num ON public.caisse_tickets(user_id, ticket_number);

-- Configuration externe (tarifs mensuels caisse, modèle de ticket, options)
-- Modifiable directement en base sans toucher au code applicatif.
CREATE TABLE IF NOT EXISTS public.caisse_config (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.caisse_config (key, value)
VALUES (
  'subscription_pricing',
  jsonb_build_object(
    'monthlyPrice', 4900,
    'currency', 'FCFA',
    'gatewayCurrency', 'XAF',
    'periodDays', 30,
    'graceDays', 3,
    'warningDaysBeforeExpiry', 5,
    'allowManualTestActivation', true,
    'note', 'Tarif mensuel modifiable sans toucher au code'
  )
)
ON CONFLICT (key) DO NOTHING;

-- Abonnement mensuel global au compte pour KIVO Caisse en ligne
CREATE TABLE IF NOT EXISTS public.caisse_subscriptions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'inactive',
  plan_code text NOT NULL DEFAULT 'caisse_monthly',
  monthly_price numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'XAF',
  period_start timestamptz,
  period_end timestamptz,
  last_payment_ref text,
  is_test boolean NOT NULL DEFAULT false,
  auto_renew boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Paiements dédiés à l'abonnement KIVO Caisse (isolés de subscription_payments Facturation)
CREATE TABLE IF NOT EXISTS public.caisse_payments (
  id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'XAF',
  cycle text NOT NULL DEFAULT 'monthly',
  status text NOT NULL DEFAULT 'pending',
  provider_session_id text,
  provider_payment_id text,
  checkout_url text,
  charged numeric,
  net_amount numeric,
  is_test boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_caisse_payments_user ON public.caisse_payments(user_id, created_at DESC);

-- RLS sur caisse_tickets, caisse_config, caisse_subscriptions, caisse_payments
ALTER TABLE public.caisse_tickets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS caisse_tickets_select ON public.caisse_tickets;
DROP POLICY IF EXISTS caisse_tickets_insert ON public.caisse_tickets;
DROP POLICY IF EXISTS caisse_tickets_update ON public.caisse_tickets;
DROP POLICY IF EXISTS caisse_tickets_delete ON public.caisse_tickets;
CREATE POLICY caisse_tickets_select ON public.caisse_tickets FOR SELECT TO authenticated USING (public.kivo_caisse_can_access(user_id));
CREATE POLICY caisse_tickets_insert ON public.caisse_tickets FOR INSERT TO authenticated WITH CHECK (public.kivo_caisse_can_access(user_id));
CREATE POLICY caisse_tickets_update ON public.caisse_tickets FOR UPDATE TO authenticated USING (public.kivo_caisse_can_access(user_id)) WITH CHECK (public.kivo_caisse_can_access(user_id));
CREATE POLICY caisse_tickets_delete ON public.caisse_tickets FOR DELETE TO authenticated USING (public.kivo_caisse_can_access(user_id));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.caisse_tickets TO authenticated;

ALTER TABLE public.caisse_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS caisse_config_select ON public.caisse_config;
CREATE POLICY caisse_config_select ON public.caisse_config FOR SELECT TO authenticated USING (true);
GRANT SELECT ON public.caisse_config TO authenticated;

ALTER TABLE public.caisse_subscriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS caisse_subscriptions_select ON public.caisse_subscriptions;
CREATE POLICY caisse_subscriptions_select ON public.caisse_subscriptions FOR SELECT TO authenticated USING (public.kivo_caisse_can_access(user_id));
GRANT SELECT ON public.caisse_subscriptions TO authenticated;

ALTER TABLE public.caisse_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS caisse_payments_select ON public.caisse_payments;
CREATE POLICY caisse_payments_select ON public.caisse_payments FOR SELECT TO authenticated USING (user_id = auth.uid());
GRANT SELECT ON public.caisse_payments TO authenticated;

-- ============================================================================
-- Fin. Vérification rapide :
--   SELECT table_name FROM information_schema.tables
--   WHERE table_schema = 'public' AND table_name LIKE 'caisse_%';
-- ============================================================================
