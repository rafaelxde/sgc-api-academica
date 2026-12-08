import type { Request, Response } from 'express';
import { ServicesRepository } from '../services/services.repository.js';
import { FinanceRepository } from './finance.repository.js';
import { competence, editRecord, listRecords, newRecord, payment, recordId, summaryPeriod } from './finance.schema.js';
import { FinanceService } from './finance.service.js';

function service(req: Request) {
  if (!req.db) throw new Error('Contexto de banco indisponível.');
  return new FinanceService(new FinanceRepository(req.db), new ServicesRepository(req.db));
}

export async function list(req: Request, res: Response) {
  res.json({ status: 'success', ...await service(req).list(listRecords.parse(req.query)) });
}

export async function summary(req: Request, res: Response) {
  res.json({ status: 'success', data: await service(req).summary(summaryPeriod.parse(req.query)) });
}

export async function create(req: Request, res: Response) {
  const data = await service(req).create(newRecord.parse(req.body));
  res.status(201).json({ status: 'success', data });
}

export async function get(req: Request, res: Response) {
  res.json({ status: 'success', data: await service(req).get(recordId.parse(req.params).id) });
}

export async function edit(req: Request, res: Response) {
  const data = await service(req).edit(recordId.parse(req.params).id, editRecord.parse(req.body));
  res.json({ status: 'success', data });
}

export async function pay(req: Request, res: Response) {
  const data = await service(req).pay(recordId.parse(req.params).id, payment.parse(req.body));
  res.json({ status: 'success', data });
}

export async function cancel(req: Request, res: Response) {
  const data = await service(req).cancel(recordId.parse(req.params).id);
  res.json({ status: 'success', data });
}

export async function monthly(req: Request, res: Response) {
  const data = await service(req).monthly(recordId.parse(req.params).id, competence.parse(req.body).competence);
  res.json({ status: 'success', data });
}
