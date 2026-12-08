import type { Request, Response, NextFunction } from 'express';
import { ServicesRepository } from './services.repository.js';
import { ServicesService } from './services.service.js';
import {
  createServiceTypeSchema,
  updateServiceTypeSchema,
  updateServiceTypeStatusSchema,
  listServiceTypesSchema,
  serviceTypeIdSchema,
  createClientServiceSchema,
  updateClientServiceSchema,
  updateClientServiceStatusSchema,
  listClientServicesSchema,
  clientServiceIdSchema,
} from './services.schema.js';

function getService(req: Request): ServicesService {
  if (!req.db) {
    throw new Error('Contexto de banco indisponível.');
  }

  return new ServicesService(
    new ServicesRepository(req.db),
  );
}

// =====================================================
// TIPOS DE SERVIÇOS
// =====================================================

export async function listServiceTypes(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listServiceTypesSchema.parse(req.query);
    const result = await getService(req).listTypes(query);

    res.status(200).json({
      status: 'success',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getServiceType(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = serviceTypeIdSchema.parse(req.params);
    const serviceType = await getService(req).findTypeById(id);

    res.status(200).json({
      status: 'success',
      data: serviceType,
    });
  } catch (error) {
    next(error);
  }
}

export async function createServiceType(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = createServiceTypeSchema.parse(req.body);
    const serviceType = await getService(req).createType(input);

    res.status(201).json({
      status: 'success',
      message: 'Tipo de serviço cadastrado com sucesso.',
      data: serviceType,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateServiceType(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = serviceTypeIdSchema.parse(req.params);
    const input = updateServiceTypeSchema.parse(req.body);

    if (Object.keys(input).length === 0) {
      res.status(400).json({
        status: 'error',
        message: 'Informe ao menos um campo para atualizar.',
      });
      return;
    }

    const serviceType = await getService(req).updateType(id, input);

    res.status(200).json({
      status: 'success',
      message: 'Tipo de serviço atualizado com sucesso.',
      data: serviceType,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateServiceTypeStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = serviceTypeIdSchema.parse(req.params);
    const { active } = updateServiceTypeStatusSchema.parse(req.body);

    const serviceType = await getService(req).updateTypeStatus(
      id,
      active,
    );

    res.status(200).json({
      status: 'success',
      message: 'Situação do tipo de serviço atualizada com sucesso.',
      data: serviceType,
    });
  } catch (error) {
    next(error);
  }
}

// =====================================================
// SERVIÇOS CONTRATADOS
// =====================================================

export async function listClientServices(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const query = listClientServicesSchema.parse(req.query);
    const result = await getService(req).listContracts(query);

    res.status(200).json({
      status: 'success',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getClientService(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = clientServiceIdSchema.parse(req.params);
    const contract = await getService(req).findContractById(id);

    res.status(200).json({
      status: 'success',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
}

export async function createClientService(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = createClientServiceSchema.parse(req.body);
    const contract = await getService(req).createContract(input);

    res.status(201).json({
      status: 'success',
      message: 'Serviço contratado com sucesso.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateClientService(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = clientServiceIdSchema.parse(req.params);
    const input = updateClientServiceSchema.parse(req.body);

    if (Object.keys(input).length === 0) {
      res.status(400).json({
        status: 'error',
        message: 'Informe ao menos um campo para atualizar.',
      });
      return;
    }

    const contract = await getService(req).updateContract(id, input);

    res.status(200).json({
      status: 'success',
      message: 'Contrato atualizado com sucesso.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
}

export async function updateClientServiceStatus(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = clientServiceIdSchema.parse(req.params);
    const { status } = updateClientServiceStatusSchema.parse(req.body);

    const contract = await getService(req).updateContractStatus(
      id,
      status,
    );

    res.status(200).json({
      status: 'success',
      message: 'Situação do contrato atualizada com sucesso.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
}
