ALTER TABLE public.client_services ADD CONSTRAINT client_services_finance_reference
  UNIQUE (id, owner_id, client_id);

CREATE TABLE public.financial_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT sgc_auth.current_user_id() REFERENCES sgc_auth.users(id),
  client_id uuid,
  client_service_id uuid,
  type text NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 200),
  amount numeric(12,2) NOT NULL CHECK (amount BETWEEN 0 AND 9999999999.99),
  due_date date,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'CANCELLED')),
  paid_at timestamptz,
  paid_amount numeric(12,2),
  payment_method text,
  competence text CHECK (competence ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (client_id, owner_id) REFERENCES public.clients (id, owner_id),
  FOREIGN KEY (client_service_id, owner_id, client_id)
    REFERENCES public.client_services (id, owner_id, client_id),
  CHECK (client_service_id IS NULL OR client_id IS NOT NULL),
  CHECK (competence IS NULL OR (client_service_id IS NOT NULL AND type = 'INCOME')),
  CHECK (
    (status = 'PAID' AND paid_amount IS NOT NULL AND paid_amount = amount
      AND paid_at IS NOT NULL AND payment_method IS NOT NULL
      AND length(btrim(payment_method)) BETWEEN 1 AND 100)
    OR (status <> 'PAID' AND paid_amount IS NULL AND paid_at IS NULL AND payment_method IS NULL)
  ),
  UNIQUE (owner_id, client_service_id, competence)
);

CREATE INDEX financial_records_owner_history ON public.financial_records (owner_id, created_at DESC, id);
CREATE INDEX financial_records_owner_due ON public.financial_records (owner_id, status, due_date);
CREATE INDEX financial_records_owner_payment ON public.financial_records (owner_id, paid_at);
CREATE INDEX financial_records_owner_client ON public.financial_records (owner_id, client_id);

CREATE TRIGGER financial_records_timestamp BEFORE UPDATE ON public.financial_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.financial_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY financial_records_owner ON public.financial_records FOR ALL TO sgc_access
  USING (owner_id = (SELECT sgc_auth.current_user_id())) WITH CHECK (owner_id = (SELECT sgc_auth.current_user_id()));
REVOKE ALL ON public.financial_records FROM PUBLIC, sgc_access;
GRANT SELECT, INSERT, UPDATE ON public.financial_records TO sgc_access;

CREATE FUNCTION public.guard_financial_update() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.status <> 'PENDING' THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'Somente lançamentos pendentes podem ser alterados.';
  END IF;
  IF ROW(OLD.id, OLD.owner_id, OLD.client_id, OLD.client_service_id, OLD.type, OLD.competence, OLD.created_at)
    IS DISTINCT FROM
    ROW(NEW.id, NEW.owner_id, NEW.client_id, NEW.client_service_id, NEW.type, NEW.competence, NEW.created_at) THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'Os vínculos do lançamento são imutáveis.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER financial_records_guard BEFORE UPDATE ON public.financial_records
  FOR EACH ROW EXECUTE FUNCTION public.guard_financial_update();

CREATE FUNCTION public.bill_new_contract() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.billing_mode <> 'MONTHLY' THEN
    INSERT INTO public.financial_records (owner_id, client_id, client_service_id, type, description, amount, due_date)
    VALUES (NEW.owner_id, NEW.client_id, NEW.id, 'INCOME',
      CASE NEW.billing_mode WHEN 'ONE_TIME' THEN 'Cobrança à vista' ELSE 'Entrada contratual' END,
      coalesce(NEW.total_amount, NEW.entry_amount), NEW.due_date);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER finance_bill_contract AFTER INSERT ON public.client_services
  FOR EACH ROW EXECUTE FUNCTION public.bill_new_contract();

CREATE FUNCTION public.generate_monthly_charge(contract_id uuid, month_key text)
RETURNS public.financial_records LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  contract public.client_services;
  charge public.financial_records;
  due date;
BEGIN
  IF month_key IS NULL OR month_key !~ '^[1-9][0-9]{3}-(0[1-9]|1[0-2])$' THEN
    RAISE SQLSTATE 'PT400' USING MESSAGE = 'Competência inválida.';
  END IF;
  SELECT * INTO contract FROM public.client_services WHERE id = contract_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE SQLSTATE 'PT404' USING MESSAGE = 'Contrato não encontrado.';
  END IF;
  SELECT * INTO charge FROM public.financial_records
    WHERE owner_id = contract.owner_id AND client_service_id = contract.id AND competence = month_key;
  IF FOUND THEN RETURN charge; END IF;

  IF contract.status <> 'ACTIVE' OR contract.billing_mode = 'ONE_TIME' THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'Este contrato não permite gerar mensalidades.';
  END IF;
  due := (month_key || '-01')::date + (contract.due_day - 1);
  IF due < contract.start_date THEN
    RAISE SQLSTATE 'PT409' USING MESSAGE = 'O vencimento é anterior ao início do contrato.';
  END IF;
  INSERT INTO public.financial_records (client_id, client_service_id, type, description, amount, due_date, competence)
  VALUES (contract.client_id, contract.id, 'INCOME', 'Mensalidade', contract.monthly_amount, due, month_key)
  RETURNING * INTO charge;
  RETURN charge;
END;
$$;

CREATE FUNCTION public.financial_summary(period_start date DEFAULT NULL, period_end date DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH reference AS (
    SELECT date_trunc('month', coalesce(period_start, period_end, (now() AT TIME ZONE 'America/Fortaleza')::date)::timestamp)::date AS month_start
  ), bounds AS (
    SELECT coalesce(period_start, month_start) AS first,
      coalesce(period_end, (month_start + interval '1 month - 1 day')::date) AS last
    FROM reference
  ), records AS (
    SELECT r.*, (r.created_at AT TIME ZONE 'America/Fortaleza')::date AS created_day,
      (r.paid_at AT TIME ZONE 'America/Fortaleza')::date AS paid_day
    FROM public.financial_records r
  )
  SELECT jsonb_build_object(
    'from', b.first, 'to', b.last,
    'records', count(r.id) FILTER (WHERE r.created_day BETWEEN b.first AND b.last),
    'received', coalesce(sum(r.paid_amount) FILTER (WHERE r.type = 'INCOME' AND r.status = 'PAID'
      AND r.paid_day BETWEEN b.first AND b.last), 0),
    'pending', coalesce(sum(r.amount) FILTER (WHERE r.type = 'INCOME' AND r.status = 'PENDING'
      AND coalesce(r.due_date, r.created_day) BETWEEN b.first AND b.last), 0),
    'expenses', coalesce(sum(r.amount) FILTER (WHERE r.type = 'EXPENSE' AND r.status <> 'CANCELLED'
      AND r.created_day BETWEEN b.first AND b.last), 0)
  ) FROM bounds b LEFT JOIN records r ON true GROUP BY b.first, b.last;
$$;

REVOKE EXECUTE ON FUNCTION public.generate_monthly_charge(uuid, text), public.financial_summary(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.generate_monthly_charge(uuid, text), public.financial_summary(date, date) TO sgc_access;
