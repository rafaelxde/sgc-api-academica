import { z } from 'zod';
import { AppError } from '../../utils/app-error.js';
import { dateRange, inOrder, paging, rangeMessage } from '../../utils/office-calendar.js';

const instant = z.iso.datetime({ offset: true });
export const appointmentId = z.object({ id: z.uuid() });
export const appointmentStatus = z.enum(['SCHEDULED', 'CANCELLED', 'DONE']);
export const newAppointment = z.strictObject({
  title: z.string().trim().min(1).max(200), description: z.string().trim().max(4000).nullish(),
  client_id: z.uuid().nullish(), start_at: instant, end_at: instant,
});
export const editAppointment = newAppointment.partial().extend({ status: z.enum(['SCHEDULED', 'DONE']).optional() })
  .refine(input => Object.keys(input).length > 0, 'Envie pelo menos um campo para editar.');
export const listAppointments = paging.extend(dateRange.shape).extend({
  status: appointmentStatus.optional(), client_id: z.uuid().optional(),
}).refine(inOrder, rangeMessage);

export function normalizeAppointment(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const aliases = { clientId: 'client_id', startAt: 'start_at', endAt: 'end_at' } as const;
  const body = { ...input } as Record<string, unknown>;
  for (const [alias, field] of Object.entries(aliases)) {
    if (!Object.hasOwn(body, alias)) continue;
    if (Object.hasOwn(body, field)) throw new AppError('Informe cada campo em apenas um formato.', 400);
    body[field] = body[alias];
    delete body[alias];
  }
  return body;
}
