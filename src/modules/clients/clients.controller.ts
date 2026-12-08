import type { Request, Response, NextFunction } from 'express';
import { ClientsRepository } from './clients.repository.js';
import { ClientsService } from './clients.service.js';
import {
  createClientSchema,
  updateClientSchema,
  updateClientStatusSchema,
  listClientsSchema,
  clientIdSchema,
} from './clients.schema.js';

function getService(req: Request): ClientsService {
  if (!req.db) {
    throw new Error('Contexto de banco indisponível.');
  }

  return new ClientsService(
    new ClientsRepository(req.db)
  );
}

export async function listClients(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = listClientsSchema.parse(req.query);
    const result = await getService(req).list(query);

    res.status(200).json({
      status: 'success',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getClient(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = clientIdSchema.parse(req.params);
    const client = await getService(req).findById(id);

    res.status(200).json({
      status: 'success',
      data: client,
    });
  } catch (error) {
    next(error);
  }
}

export async function createClient(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = createClientSchema.parse(req.body);
    const client = await getService(req).create(input);

    res.status(201).json({
      status: 'success',
      message: 'Cliente cadastrado com sucesso.',
      data: client,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateClient(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = clientIdSchema.parse(req.params);
    const input = updateClientSchema.parse(req.body);

    if (Object.keys(input).length === 0) {
      res.status(400).json({
        status: 'error',
        message: 'Informe ao menos um campo para atualizar.',
      });
      return;
    }

    const client = await getService(req).update(id, input);

    res.status(200).json({
      status: 'success',
      message: 'Cliente atualizado com sucesso.',
      data: client,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateClientStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = clientIdSchema.parse(req.params);
    const { status } = updateClientStatusSchema.parse(req.body);

    const client = await getService(req).updateStatus(id, status);

    res.status(200).json({
      status: 'success',
      message: 'Situação do cliente atualizada com sucesso.',
      data: client,
    });
  } catch (error) {
    next(error);
  }
}
