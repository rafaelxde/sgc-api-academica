import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { paging } from '../../utils/office-calendar.js';
import { AppointmentsRepository } from '../appointments/appointments.repository.js';
import { FinanceRepository } from '../finance/finance.repository.js';
import { FinanceService } from '../finance/finance.service.js';
import { ServicesRepository } from '../services/services.repository.js';
import { ClientsRepository } from './clients.repository.js';
import { clientIdSchema } from './clients.schema.js';

const page = paging.shape.page.removeDefault().optional();
const limit = paging.shape.limit.removeDefault().optional();
const historyQuery = paging.extend({
  services_page: page, services_limit: limit,
  financial_page: page, financial_limit: limit,
  appointments_page: page, appointments_limit: limit,
});

export async function getClientProfile(req: Request, res: Response) {
  const { id } = clientIdSchema.parse(req.params);
  const query = historyQuery.parse(req.query);
  const db = req.db;
  if (!db) throw new Error('Contexto de banco indisponível.');
  const client = await new ClientsRepository(db).findById(id);
  if (!client) throw new AppError('Cliente não encontrado.', 404);

  const contracts = new ServicesRepository(db);
  const finance = new FinanceService(new FinanceRepository(db), contracts);
  const agenda = new AppointmentsRepository(db);
  const forHistory = (page: number | undefined, limit: number | undefined) => ({
    page: page ?? query.page, limit: limit ?? query.limit, client_id: client.id,
  });
  const [services, financialRecords, appointments] = await Promise.all([
    contracts.findAllContracts(forHistory(query.services_page, query.services_limit)),
    finance.list({ ...forHistory(query.financial_page, query.financial_limit), date_field: 'created_at' }),
    agenda.list(forHistory(query.appointments_page, query.appointments_limit)),
  ]);
  res.json({ status: 'success', data: { client, services, financial_records: financialRecords, appointments } });
}
