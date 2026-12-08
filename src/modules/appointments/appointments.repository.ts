import type { z } from 'zod';
import { Database, Filter } from '../../db/database.js';
import { shiftDay } from '../../utils/office-calendar.js';
import type { editAppointment, listAppointments, newAppointment } from './appointments.schema.js';

export type Appointment = {
  id: string; owner_id: string; client_id: string | null;
  title: string; description: string | null; start_at: string; end_at: string;
  status: 'SCHEDULED' | 'CANCELLED' | 'DONE'; created_at: string; updated_at: string;
};

export class AppointmentsRepository {
  constructor(private readonly db: Database) {}

  list({ page, limit, status, client_id, from, to }: z.output<typeof listAppointments>) {
    const filter = new Filter();
    if (status) filter.add('status = ?', status);
    if (client_id) filter.add('client_id = ?', client_id);
    if (from) filter.add('end_at > ?', from + 'T00:00:00-03:00');
    if (to) filter.add('start_at < ?', shiftDay(to, 1) + 'T00:00:00-03:00');
    return this.db.list<Appointment>('appointments', filter, 'start_at, id', page, limit);
  }

  get(id: string) {
    return this.db.find<Appointment>('appointments', id);
  }

  overlapping(start: string, end: string, except?: string) {
    const filter = new Filter().add("status = 'SCHEDULED' AND start_at < ? AND end_at > ?", end, start);
    if (except) filter.add('id <> ?', except);
    return this.db.one<Pick<Appointment, 'id' | 'start_at' | 'end_at'>>(
      'SELECT id, start_at, end_at FROM public.appointments' + filter.sql + ' ORDER BY start_at, id LIMIT 1',
      filter.values,
    );
  }

  create(input: z.output<typeof newAppointment>) {
    return this.db.insert<Appointment>('appointments', input);
  }

  update(id: string, timestamp: string, input: z.output<typeof editAppointment> | { status: 'CANCELLED' }) {
    const filter = new Filter().add('id = ? AND updated_at = ?', id, timestamp).add("status = 'SCHEDULED'");
    return this.db.update<Appointment>('appointments', input, filter);
  }
}
