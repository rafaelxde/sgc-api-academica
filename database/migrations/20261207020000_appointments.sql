CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT sgc_auth.current_user_id() REFERENCES sgc_auth.users(id),
  client_id uuid,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  description text,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'CANCELLED', 'DONE')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (start_at < end_at),
  UNIQUE (id, owner_id),
  FOREIGN KEY (client_id, owner_id) REFERENCES public.clients (id, owner_id),
  EXCLUDE USING gist (owner_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
    WHERE (status = 'SCHEDULED')
);

CREATE INDEX appointments_owner_start ON public.appointments (owner_id, start_at, id);
CREATE INDEX appointments_owner_client ON public.appointments (owner_id, client_id);
CREATE INDEX appointments_owner_created ON public.appointments (owner_id, created_at);
CREATE TRIGGER appointments_timestamp BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
CREATE POLICY appointments_owner ON public.appointments FOR ALL TO sgc_access
  USING (owner_id = (SELECT sgc_auth.current_user_id())) WITH CHECK (owner_id = (SELECT sgc_auth.current_user_id()));
REVOKE ALL ON public.appointments FROM PUBLIC, sgc_access;
GRANT SELECT, INSERT, UPDATE ON public.appointments TO sgc_access;

ALTER TABLE public.client_services
  ADD CONSTRAINT client_services_appointment_owner
    FOREIGN KEY (appointment_id, owner_id) REFERENCES public.appointments (id, owner_id),
  ADD CONSTRAINT client_services_one_appointment UNIQUE (appointment_id);

CREATE FUNCTION public.complete_converted_appointment() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  original public.appointments;
BEGIN
  IF NEW.appointment_id IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO original FROM public.appointments
    WHERE id = NEW.appointment_id AND owner_id = NEW.owner_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE SQLSTATE 'PT404' USING MESSAGE = 'Compromisso não encontrado.';
  END IF;
  IF original.status = 'CANCELLED' OR (original.client_id IS NOT NULL AND original.client_id <> NEW.client_id) THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'O compromisso não pode ser convertido para este cliente.';
  END IF;
  UPDATE public.appointments SET client_id = NEW.client_id, status = 'DONE' WHERE id = original.id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER complete_converted_appointment BEFORE INSERT ON public.client_services
  FOR EACH ROW EXECUTE FUNCTION public.complete_converted_appointment();
