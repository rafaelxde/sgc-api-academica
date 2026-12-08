import { z } from 'zod';
import { dateRange, inOrder, paging, rangeMessage } from '../../utils/office-calendar.js';

const money = z.union([z.string(), z.number()]).transform(String)
  .pipe(z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, 'Informe um valor com até duas casas decimais.'));
const type = z.enum(['INCOME', 'EXPENSE']);
export const recordId = z.object({ id: z.uuid() });
export const newRecord = z.strictObject({
  type, amount: money, description: z.string().trim().min(1).max(200),
  due_date: z.iso.date().nullish(), client_id: z.uuid().nullish(), client_service_id: z.uuid().nullish(),
});
export const editRecord = newRecord.pick({ amount: true, description: true, due_date: true }).partial()
  .refine(fields => Object.keys(fields).length > 0, 'Envie pelo menos um campo para editar.');
export const payment = z.strictObject({
  amount: money.optional(), paid_at: z.iso.datetime({ offset: true }).optional(),
  payment_method: z.string().trim().min(1).max(100),
});
export const competence = z.strictObject({ competence: z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/) });
export const summaryPeriod = dateRange.refine(inOrder, rangeMessage);
export const listRecords = paging.extend(dateRange.shape).extend({
  client_id: z.uuid().optional(), type: type.optional(),
  status: z.enum(['PENDING', 'OVERDUE', 'PAID', 'CANCELLED']).optional(),
  date_field: z.enum(['created_at', 'due_date', 'paid_at']).default('created_at'),
  attention: z.enum(['overdue', 'upcoming']).optional(),
}).refine(inOrder, rangeMessage);
