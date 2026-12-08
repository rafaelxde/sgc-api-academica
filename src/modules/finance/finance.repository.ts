import type { z } from 'zod';
import { Database, Filter } from '../../db/database.js';
import { shiftDay } from '../../utils/office-calendar.js';
import type { listRecords, newRecord, summaryPeriod } from './finance.schema.js';

export type RecordRow = {
  id: string; owner_id: string; client_id: string | null; client_service_id: string | null;
  type: 'INCOME' | 'EXPENSE'; description: string; amount: number; due_date: string | null;
  status: 'PENDING' | 'PAID' | 'CANCELLED'; paid_at: string | null; paid_amount: number | null;
  payment_method: string | null; competence: string | null; created_at: string; updated_at: string;
};

export class FinanceRepository {
  constructor(private readonly db: Database) {}

  list(input: z.output<typeof listRecords>, today: string) {
    const { page, limit, type, status, client_id, date_field, from, to, attention } = input;
    const filter = new Filter();
    if (client_id) filter.add('client_id = ?', client_id);
    if (type) filter.add('type = ?', type);
    if (status) filter.add('status = ?', status === 'OVERDUE' ? 'PENDING' : status);
    if (status === 'OVERDUE') filter.add('due_date < ?', today);
    if (status === 'PENDING') filter.add('due_date IS NULL OR due_date >= ?', today);
    if (attention) filter.add("type = 'INCOME' AND status = 'PENDING'");
    if (attention === 'overdue') filter.add('due_date < ?', today);
    if (attention === 'upcoming') filter.add('due_date BETWEEN ? AND ?', today, shiftDay(today, 5));

    const column = { created_at: 'created_at', due_date: 'due_date', paid_at: 'paid_at' }[date_field];
    if (column === 'due_date') {
      if (from) filter.add('due_date >= ?', from);
      if (to) filter.add('due_date <= ?', to);
    } else {
      if (from) filter.add(column + ' >= ?', from + 'T00:00:00-03:00');
      if (to) filter.add(column + ' < ?', shiftDay(to, 1) + 'T00:00:00-03:00');
    }
    return this.db.list<RecordRow>('financial_records', filter, 'created_at DESC, id', page, limit);
  }

  get(id: string) {
    return this.db.find<RecordRow>('financial_records', id);
  }

  insert(input: z.output<typeof newRecord>) {
    return this.db.insert<RecordRow>('financial_records', input);
  }

  changePending(id: string, fields: Record<string, unknown>, expectedAmount?: number) {
    const filter = new Filter().add('id = ?', id).add("status = 'PENDING'");
    if (expectedAmount !== undefined) filter.add('amount = ?', expectedAmount);
    return this.db.update<RecordRow>('financial_records', fields, filter);
  }

  async monthly(id: string, month: string): Promise<RecordRow> {
    const result = await this.db.one<RecordRow>('SELECT * FROM public.generate_monthly_charge($1, $2)', [id, month]);
    if (!result) throw new Error('A função de mensalidades não retornou um lançamento.');
    return result;
  }

  async summary(input: z.output<typeof summaryPeriod>) {
    const [result] = await this.db.query<{ data: unknown }>(
      'SELECT public.financial_summary($1, $2) AS data', [input.from ?? null, input.to ?? null],
    );
    return result.data;
  }
}
