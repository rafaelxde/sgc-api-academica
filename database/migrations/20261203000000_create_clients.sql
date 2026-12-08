CREATE TABLE public.clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL DEFAULT sgc_auth.current_user_id()
    REFERENCES sgc_auth.users(id) ON DELETE RESTRICT,

  name TEXT NOT NULL,
  document TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  notes TEXT,

  status TEXT NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'INACTIVE')),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT clients_name_not_empty
    CHECK (length(trim(name)) > 0),

  CONSTRAINT clients_document_format
    CHECK (
      document IS NULL
      OR document = ''
      OR document ~ '^[0-9]{11}$'
      OR document ~ '^[A-Z0-9]{12}[0-9]{2}$'
    )
);

-- Impede documentos duplicados para o mesmo proprietário.
CREATE UNIQUE INDEX clients_owner_document_unique
  ON public.clients (owner_id, document)
  WHERE document IS NOT NULL AND document <> '';

-- Índices para consultas por proprietário.
CREATE INDEX clients_owner_created_at_idx
  ON public.clients (owner_id, created_at DESC);

CREATE INDEX clients_owner_name_idx
  ON public.clients (owner_id, name);

-- Atualiza automaticamente a data de modificação.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER clients_set_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Habilita proteção por linha.
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

-- Cada usuário só pode consultar os próprios clientes.
CREATE POLICY "clients_select_own"
  ON public.clients
  FOR SELECT
  TO sgc_access
  USING (owner_id = (SELECT sgc_auth.current_user_id()));

-- Cada usuário só pode cadastrar clientes em seu próprio nome.
CREATE POLICY "clients_insert_own"
  ON public.clients
  FOR INSERT
  TO sgc_access
  WITH CHECK (owner_id = (SELECT sgc_auth.current_user_id()));

-- Cada usuário só pode atualizar os próprios clientes.
CREATE POLICY "clients_update_own"
  ON public.clients
  FOR UPDATE
  TO sgc_access
  USING (owner_id = (SELECT sgc_auth.current_user_id()))
  WITH CHECK (owner_id = (SELECT sgc_auth.current_user_id()));

-- Permissões de acesso pela API.
GRANT SELECT, INSERT, UPDATE
  ON public.clients TO sgc_access;
