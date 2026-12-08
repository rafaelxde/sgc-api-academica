import type { z } from 'zod';
import { AppError } from '../../utils/app-error.js';
import { createClientServiceSchema } from '../services/services.schema.js';
import type { ServicesService } from '../services/services.service.js';
import type { AppointmentsRepository } from './appointments.repository.js';
import type { editAppointment, listAppointments, newAppointment } from './appointments.schema.js';

export class AppointmentsService {
  constructor(private readonly repository: AppointmentsRepository, private readonly contracts: ServicesService) {}

  list(input: z.output<typeof listAppointments>) { return this.repository.list(input); }

  async get(id: string) {
    const record = await this.repository.get(id);
    if (!record) throw new AppError('Compromisso não encontrado.', 404);
    return record;
  }

  async create(input: z.output<typeof newAppointment>) {
    return this.checkSchedule(input.start_at, input.end_at, () => this.repository.create(input));
  }

  async edit(id: string, input: z.output<typeof editAppointment>) {
    const current = await this.get(id);
    if (current.status !== 'SCHEDULED') throw new AppError('Somente compromissos agendados podem ser alterados.', 409);
    const start = input.start_at ?? current.start_at;
    const end = input.end_at ?? current.end_at;
    const changed = await this.checkSchedule(start, end,
      () => this.repository.update(id, current.updated_at, input), id);
    if (!changed) throw new AppError('O compromisso foi alterado. Consulte novamente.', 409);
    return changed;
  }

  async cancel(id: string) {
    const current = await this.get(id);
    if (current.status === 'CANCELLED') return current;
    const updated = await this.repository.update(id, current.updated_at, { status: 'CANCELLED' });
    if (!updated) throw new AppError('O compromisso foi concluído ou alterado.', 409);
    return updated;
  }

  async convert(id: string, input: Record<string, unknown>) {
    const original = await this.get(id);
    if (input.client_id && original.client_id && input.client_id !== original.client_id) {
      throw new AppError('O compromisso pertence a outro cliente.', 409);
    }
    const contract = createClientServiceSchema.parse({ ...input, client_id: original.client_id ?? input.client_id });
    return this.contracts.createContract({ ...contract, appointment_id: id });
  }

  private async conflict(start: string, end: string, except?: string, knownConflict = false) {
    const overlap = await this.repository.overlapping(start, end, except);
    if (!overlap && !knownConflict) return;
    throw new AppError('Já existe compromisso nesse intervalo.', 409, 'APPOINTMENT_CONFLICT',
      overlap ? { conflictingAppointmentId: overlap.id, startAt: overlap.start_at, endAt: overlap.end_at } : undefined);
  }

  private async checkSchedule<T>(start: string, end: string, save: () => Promise<T>, except?: string) {
    if (Date.parse(start) >= Date.parse(end)) throw new AppError('O fim deve ser posterior ao início.', 400);
    await this.conflict(start, end, except);
    try { return await save(); }
    catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === '23P01') {
        await this.conflict(start, end, except, true);
      }
      throw error;
    }
  }
}
