CREATE FUNCTION public.get_dashboard(period_start date DEFAULT NULL, period_end date DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH office AS (
    SELECT (now() AT TIME ZONE 'America/Fortaleza')::date AS today
  ), windows AS (
    SELECT today, today + 5 AS last_attention_day,
      (today - 29)::timestamp AT TIME ZONE 'America/Fortaleza' AS recent_start,
      today::timestamp AT TIME ZONE 'America/Fortaleza' AS attention_start,
      (today + 6)::timestamp AT TIME ZONE 'America/Fortaleza' AS attention_end
    FROM office
  ), totals AS (
    SELECT public.financial_summary(period_start, period_end) AS value
  )
  SELECT jsonb_build_object(
    'period', jsonb_build_object('from', totals.value -> 'from', 'to', totals.value -> 'to'),
    'finance', totals.value - 'from' - 'to',
    'clients', (SELECT jsonb_build_object(
      'total', count(*), 'new_last_30_days', count(*) FILTER (WHERE created_at >= w.recent_start)
    ) FROM public.clients),
    'appointments', (SELECT jsonb_build_object(
      'total', count(*), 'new_last_30_days', count(*) FILTER (WHERE created_at >= w.recent_start)
    ) FROM public.appointments),
    'overdue', (SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.due_date, r.id), '[]'::jsonb)
      FROM (SELECT id, client_id, description, due_date, amount, 'OVERDUE'::text AS status
        FROM public.financial_records
        WHERE type = 'INCOME' AND status = 'PENDING' AND due_date < w.today
        ORDER BY due_date, id LIMIT 20) AS r),
    'upcoming_charges', (SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.due_date, r.id), '[]'::jsonb)
      FROM (SELECT id, client_id, description, due_date, amount, status
        FROM public.financial_records
        WHERE type = 'INCOME' AND status = 'PENDING' AND due_date BETWEEN w.today AND w.last_attention_day
        ORDER BY due_date, id LIMIT 20) AS r),
    'upcoming_appointments', (SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.start_at, a.id), '[]'::jsonb)
      FROM (SELECT id, client_id, title, start_at, end_at, status FROM public.appointments
        WHERE status = 'SCHEDULED' AND start_at < w.attention_end AND end_at > w.attention_start
        ORDER BY start_at, id LIMIT 20) AS a)
  ) FROM windows w CROSS JOIN totals;
$$;

REVOKE EXECUTE ON FUNCTION public.get_dashboard(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_dashboard(date, date) TO sgc_access;
