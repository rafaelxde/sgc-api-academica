-- =====================================================
-- MÓDULO 02: CATÁLOGO DE SERVIÇOS
-- =====================================================

-- Garante a chave composta na tabela de clientes.
-- Necessária para validar o proprietário do relacionamento.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conname = 'clients_id_owner_unique'
      AND conrelid = 'public.clients'::regclass
      AND contype = 'u'
      AND conkey = ARRAY[
        (
          SELECT attnum
          FROM pg_catalog.pg_attribute
          WHERE attrelid = 'public.clients'::regclass
            AND attname = 'id'
        ),
        (
          SELECT attnum
          FROM pg_catalog.pg_attribute
          WHERE attrelid = 'public.clients'::regclass
            AND attname = 'owner_id'
        )
      ]::SMALLINT[]
  ) THEN
    ALTER TABLE public.clients
      ADD CONSTRAINT clients_id_owner_unique UNIQUE (id, owner_id);
  END IF;
END;
$$;

CREATE TABLE public.service_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  owner_id UUID NOT NULL DEFAULT sgc_auth.current_user_id()
    REFERENCES sgc_auth.users(id) ON DELETE RESTRICT,

  name TEXT NOT NULL,
  description TEXT,
  category TEXT,

  active BOOLEAN NOT NULL DEFAULT TRUE,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT service_types_name_not_empty
    CHECK (length(trim(name)) > 0),

  CONSTRAINT service_types_id_owner_unique
    UNIQUE (id, owner_id)
);

-- Índices para consultas por proprietário.
CREATE INDEX service_types_owner_created_at_idx
  ON public.service_types (owner_id, created_at DESC);

CREATE INDEX service_types_owner_name_idx
  ON public.service_types (owner_id, name);

-- Atualização automática da data de modificação.
CREATE TRIGGER service_types_set_updated_at
  BEFORE UPDATE ON public.service_types
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Habilita proteção por linha.
ALTER TABLE public.service_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_types_select_own"
  ON public.service_types
  FOR SELECT
  TO sgc_access
  USING (owner_id = (SELECT sgc_auth.current_user_id()));

CREATE POLICY "service_types_insert_own"
  ON public.service_types
  FOR INSERT
  TO sgc_access
  WITH CHECK (owner_id = (SELECT sgc_auth.current_user_id()));

CREATE POLICY "service_types_update_own"
  ON public.service_types
  FOR UPDATE
  TO sgc_access
  USING (owner_id = (SELECT sgc_auth.current_user_id()))
  WITH CHECK (owner_id = (SELECT sgc_auth.current_user_id()));

GRANT SELECT, INSERT, UPDATE
  ON public.service_types TO sgc_access;

-- =====================================================
-- MÓDULO 02: SERVIÇOS CONTRATADOS
-- =====================================================

CREATE TABLE public.client_services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  owner_id UUID NOT NULL DEFAULT sgc_auth.current_user_id()
    REFERENCES sgc_auth.users(id) ON DELETE RESTRICT,

  client_id UUID NOT NULL,
  service_type_id UUID NOT NULL,

  billing_mode TEXT NOT NULL
    CHECK (billing_mode IN (
      'ONE_TIME',
      'ENTRY_AND_MONTHLY',
      'MONTHLY'
    )),

  total_amount NUMERIC(12,2),
  entry_amount NUMERIC(12,2),
  monthly_amount NUMERIC(12,2),

  start_date DATE,
  due_date DATE,
  due_day SMALLINT,

  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELED')),

  appointment_id UUID,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Integridade dos relacionamentos por proprietário.
  CONSTRAINT client_services_client_owner_fk
    FOREIGN KEY (client_id, owner_id)
    REFERENCES public.clients (id, owner_id)
    ON DELETE RESTRICT,

  CONSTRAINT client_services_service_type_owner_fk
    FOREIGN KEY (service_type_id, owner_id)
    REFERENCES public.service_types (id, owner_id)
    ON DELETE RESTRICT,

  CONSTRAINT client_services_id_owner_unique
    UNIQUE (id, owner_id),

  -- Valores das cobranças devem ser maiores que zero.
  CONSTRAINT client_services_amounts_positive
    CHECK (
      (total_amount IS NULL OR total_amount > 0)
      AND (entry_amount IS NULL OR entry_amount > 0)
      AND (monthly_amount IS NULL OR monthly_amount > 0)
    ),

  -- Regras específicas de cada modalidade.
  CONSTRAINT client_services_billing_rules
    CHECK (
      (
        billing_mode = 'ONE_TIME'
        AND total_amount IS NOT NULL
        AND due_date IS NOT NULL
        AND entry_amount IS NULL
        AND monthly_amount IS NULL
        AND start_date IS NULL
        AND due_day IS NULL
      )
      OR
      (
        billing_mode = 'ENTRY_AND_MONTHLY'
        AND total_amount IS NULL
        AND entry_amount IS NOT NULL
        AND monthly_amount IS NOT NULL
        AND due_date IS NOT NULL
        AND start_date IS NOT NULL
        AND due_day IS NOT NULL
        AND due_day BETWEEN 1 AND 28
      )
      OR
      (
        billing_mode = 'MONTHLY'
        AND total_amount IS NULL
        AND entry_amount IS NULL
        AND monthly_amount IS NOT NULL
        AND due_date IS NULL
        AND start_date IS NOT NULL
        AND due_day IS NOT NULL
        AND due_day BETWEEN 1 AND 28
      )
    )
);

-- Índices para consultas por proprietário e relacionamentos.
CREATE INDEX client_services_owner_created_at_idx
  ON public.client_services (owner_id, created_at DESC);

CREATE INDEX client_services_owner_client_idx
  ON public.client_services (owner_id, client_id);

CREATE INDEX client_services_owner_service_type_idx
  ON public.client_services (owner_id, service_type_id);

CREATE INDEX client_services_owner_status_idx
  ON public.client_services (owner_id, status);

-- Atualização automática da data de modificação.
CREATE TRIGGER client_services_set_updated_at
  BEFORE UPDATE ON public.client_services
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Habilita proteção por linha.
ALTER TABLE public.client_services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "client_services_select_own"
  ON public.client_services
  FOR SELECT
  TO sgc_access
  USING (owner_id = (SELECT sgc_auth.current_user_id()));

CREATE POLICY "client_services_insert_own"
  ON public.client_services
  FOR INSERT
  TO sgc_access
  WITH CHECK (owner_id = (SELECT sgc_auth.current_user_id()));

CREATE POLICY "client_services_update_own"
  ON public.client_services
  FOR UPDATE
  TO sgc_access
  USING (owner_id = (SELECT sgc_auth.current_user_id()))
  WITH CHECK (owner_id = (SELECT sgc_auth.current_user_id()));

GRANT SELECT, INSERT, UPDATE
  ON public.client_services TO sgc_access;
