import type { z } from 'zod';
import { AppError } from '../../utils/app-error.js';
import { todayAtOffice } from '../../utils/office-calendar.js';
import type { ServicesRepository } from '../services/services.repository.js';
import type { FinanceRepository, RecordRow } from './finance.repository.js';
import type { editRecord, listRecords, newRecord, payment, summaryPeriod } from './finance.schema.js';

export function effectiveStatus(record: RecordRow, today = todayAtOffice()) {
  const overdue = record.status === 'PENDING' && record.due_date !== null && record.due_date < today;
  return { ...record, status: overdue ? 'OVERDUE' as const : record.status };
}

export class FinanceService {
  constructor(private readonly repository: FinanceRepository, private readonly contracts: ServicesRepository) {}

  async list(query: z.output<typeof listRecords>) {
    const today = todayAtOffice();
    const page = await this.repository.list(query, today);
    return { ...page, data: page.data.map(record => effectiveStatus(record, today)) };
  }

  async get(id: string) {
    const record = await this.repository.get(id);
    if (!record) throw new AppError('Lançamento não encontrado.', 404);
    return effectiveStatus(record);
  }

  async create(input: z.output<typeof newRecord>) {
    let clientId = input.client_id;
    if (input.client_service_id) {
      const contract = await this.contracts.findContractById(input.client_service_id);
      if (!contract) throw new AppError('Contrato não encontrado.', 404);
      if (clientId && clientId !== contract.client_id) throw new AppError('O contrato pertence a outro cliente.', 409);
      clientId = contract.client_id;
    }
    if (clientId && !input.client_service_id && !(await this.contracts.findClientStatus(clientId))) {
      throw new AppError('Cliente não encontrado.', 404);
    }
    return effectiveStatus(await this.repository.insert({ ...input, client_id: clientId }));
  }

  edit(id: string, fields: z.output<typeof editRecord>) {
    return this.alter(id, fields);
  }

  cancel(id: string) {
    return this.alter(id, { status: 'CANCELLED' });
  }

  async pay(id: string, input: z.output<typeof payment>) {
    const record = await this.get(id);
    if (input.amount !== undefined && Number(input.amount) !== Number(record.amount)) {
      throw new AppError('O pagamento deve corresponder ao valor total do lançamento.', 409);
    }
    return this.alter(id, {
      status: 'PAID', paid_at: input.paid_at ?? new Date().toISOString(),
      paid_amount: record.amount, payment_method: input.payment_method,
    }, record.amount);
  }

  async monthly(id: string, competence: string) {
    return effectiveStatus(await this.repository.monthly(id, competence));
  }

  summary(period: z.output<typeof summaryPeriod>) {
    return this.repository.summary(period);
  }

  private async alter(id: string, fields: Record<string, unknown>, expectedAmount?: number) {
    const changed = await this.repository.changePending(id, fields, expectedAmount);
    if (changed) return effectiveStatus(changed);
    await this.get(id);
    throw new AppError('O lançamento foi alterado ou já saiu da situação pendente.', 409);
  }
}
