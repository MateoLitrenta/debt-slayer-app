-- =============================================================================
-- PROPUESTA DE TABLAS PERSONALIZADAS PARA CLEAN START (NO EJECUTADA — REQUIERE AUTORIZACIÓN)
-- Archivo: supabase/proposals/004_user_catalogs_clean_start.sql
-- Propósito:
--   Agrega persistencia real en Supabase para catálogos 100% definidos por el usuario
--   (sin arrays ni datos predefinidos hardcodeados en el frontend):
--     1. public.income_sources     (Ingresos frecuentes personalizados)
--     2. public.user_projects      (Proyectos personalizados activos/archivados)
--     3. public.expense_templates  (Accesos rápidos de gastos variables y gastos fijos)
--     4. public.custom_habits      (Hábitos y entrenamientos personalizados)
--     5. public.transactions.project_id (Vínculo real de cobros a proyectos)
--
-- SEGURIDAD:
--   - Conserva exactamente el mismo alcance RLS existente (NO amplía permisos).
--   - Todas las tablas nacen con RLS habilitada y políticas espejo del alcance actual.
--   - Cuando se apruebe 001_harden_rls_and_migrate_owner.sql, deberá migrar también
--     estas tablas al auth.uid() del propietario y revocar acceso anon.
--   - Ejecutar SOLO con autorización explícita del propietario.
-- =============================================================================

BEGIN;

-- 1) Fuentes de ingresos frecuentes definidas por el usuario
CREATE TABLE IF NOT EXISTS public.income_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'ARS')),
  frequency text NOT NULL DEFAULT 'mensual',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_income_sources_user ON public.income_sources (user_id, created_at DESC);
ALTER TABLE public.income_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY income_sources_all_own
  ON public.income_sources FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY income_sources_chicha_personal_access
  ON public.income_sources FOR ALL
  USING (user_id = '11111111-1111-1111-1111-111111111111'::uuid)
  WITH CHECK (user_id = '11111111-1111-1111-1111-111111111111'::uuid);

-- 2) Proyectos personalizados del usuario
CREATE TABLE IF NOT EXISTS public.user_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_projects_user ON public.user_projects (user_id, created_at DESC);
ALTER TABLE public.user_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_projects_all_own
  ON public.user_projects FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY user_projects_chicha_personal_access
  ON public.user_projects FOR ALL
  USING (user_id = '11111111-1111-1111-1111-111111111111'::uuid)
  WITH CHECK (user_id = '11111111-1111-1111-1111-111111111111'::uuid);

-- 3) Plantillas de gastos variables (accesos rápidos) y gastos fijos (compromisos)
CREATE TABLE IF NOT EXISTS public.expense_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('variable', 'fixed')),
  name text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'ARS')),
  frequency text,
  due_day integer CHECK (due_day IS NULL OR (due_day >= 1 AND due_day <= 31)),
  category text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expense_templates_user ON public.expense_templates (user_id, kind, created_at DESC);
ALTER TABLE public.expense_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY expense_templates_all_own
  ON public.expense_templates FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY expense_templates_chicha_personal_access
  ON public.expense_templates FOR ALL
  USING (user_id = '11111111-1111-1111-1111-111111111111'::uuid)
  WITH CHECK (user_id = '11111111-1111-1111-1111-111111111111'::uuid);

-- 4) Hábitos personalizados (estado físico y rutinas)
CREATE TABLE IF NOT EXISTS public.custom_habits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  counts_as_workout boolean NOT NULL DEFAULT false,
  xp_reward integer NOT NULL DEFAULT 50 CHECK (xp_reward >= 0 AND xp_reward <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_custom_habits_user ON public.custom_habits (user_id, created_at DESC);
ALTER TABLE public.custom_habits ENABLE ROW LEVEL SECURITY;

CREATE POLICY custom_habits_all_own
  ON public.custom_habits FOR ALL
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY custom_habits_chicha_personal_access
  ON public.custom_habits FOR ALL
  USING (user_id = '11111111-1111-1111-1111-111111111111'::uuid)
  WITH CHECK (user_id = '11111111-1111-1111-1111-111111111111'::uuid);

-- 5) Vínculo opcional de transacciones de ingreso con proyectos del usuario
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS project_id uuid REFERENCES public.user_projects(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_project_id
  ON public.transactions (user_id, project_id)
  WHERE project_id IS NOT NULL;

COMMIT;
