import { AppError } from '../../utils/app-error.js';
import { createClientServiceSchema } from './services.schema.js';
import { ServicesRepository } from './services.repository.js';

import type {
  CreateServiceTypeDTO,
  UpdateServiceTypeDTO,
  ListServiceTypesQuery,
  CreateClientServiceDTO,
  UpdateClientServiceDTO,
  ListClientServicesQuery,
  ClientServiceStatus,
} from './services.types.js';

export class ServicesService {
  constructor(
    private readonly repository: ServicesRepository,
  ) {}

  // =====================================================
  // TIPOS DE SERVIÇOS
  // =====================================================

  async listTypes(query: ListServiceTypesQuery) {
    return this.repository.findAllTypes(query);
  }

  async findTypeById(id: string) {
    const serviceType = await this.repository.findTypeById(id);

    if (!serviceType) {
      throw new AppError('Tipo de serviço não encontrado.', 404);
    }

    return serviceType;
  }

  async createType(input: CreateServiceTypeDTO) {
    return this.repository.createType(input);
  }

  async updateType(id: string, input: UpdateServiceTypeDTO) {
    const serviceType = await this.repository.updateType(id, input);

    if (!serviceType) {
      throw new AppError('Tipo de serviço não encontrado.', 404);
    }

    return serviceType;
  }

  async updateTypeStatus(id: string, active: boolean) {
    const serviceType = await this.repository.updateTypeStatus(
      id,
      active,
    );

    if (!serviceType) {
      throw new AppError('Tipo de serviço não encontrado.', 404);
    }

    return serviceType;
  }

  // =====================================================
  // SERVIÇOS CONTRATADOS
  // =====================================================

  async listContracts(query: ListClientServicesQuery) {
    return this.repository.findAllContracts(query);
  }

  async findContractById(id: string) {
    const contract = await this.repository.findContractById(id);

    if (!contract) {
      throw new AppError('Contrato não encontrado.', 404);
    }

    return contract;
  }

  async createContract(input: CreateClientServiceDTO & { appointment_id?: string }) {
    const clientStatus = await this.repository.findClientStatus(
      input.client_id,
    );

    if (!clientStatus) {
      throw new AppError('Cliente não encontrado.', 404);
    }

    if (clientStatus !== 'ACTIVE') {
      throw new AppError(
        'Não é possível contratar serviços para um cliente inativo.',
        409,
      );
    }

    const serviceTypeActive = await this.repository.findTypeActive(
      input.service_type_id,
    );

    if (serviceTypeActive === null) {
      throw new AppError('Tipo de serviço não encontrado.', 404);
    }

    if (!serviceTypeActive) {
      throw new AppError(
        'Não é possível contratar um tipo de serviço inativo.',
        409,
      );
    }

    return this.repository.createContract(input);
  }

  async updateContract(
    id: string,
    input: UpdateClientServiceDTO,
  ) {
    const currentContract = await this.repository.findContractById(id);

    if (!currentContract) {
      throw new AppError('Contrato não encontrado.', 404);
    }

    const updatedData = {
      client_id: currentContract.client_id,
      service_type_id: currentContract.service_type_id,
      billing_mode: currentContract.billing_mode,
      total_amount: currentContract.total_amount,
      entry_amount: currentContract.entry_amount,
      monthly_amount: currentContract.monthly_amount,
      start_date: currentContract.start_date,
      due_date: currentContract.due_date,
      due_day: currentContract.due_day,
      ...input,
    };

    const validation = createClientServiceSchema.safeParse(updatedData);

    if (!validation.success) {
      throw new AppError(
        'Os dados atualizados não formam uma configuração válida de cobrança.',
        400,
      );
    }

    const {
      billing_mode,
      total_amount,
      entry_amount,
      monthly_amount,
      start_date,
      due_date,
      due_day,
    } = validation.data;

    const billingData: UpdateClientServiceDTO = {
      billing_mode,
      total_amount,
      entry_amount,
      monthly_amount,
      start_date,
      due_date,
      due_day,
    };

    const contract = await this.repository.updateContract(id, billingData);

    if (!contract) {
      throw new AppError('Contrato não encontrado.', 404);
    }

    return contract;
  }

  async updateContractStatus(
    id: string,
    status: ClientServiceStatus,
  ) {
    const contract = await this.repository.updateContractStatus(
      id,
      status,
    );

    if (!contract) {
      throw new AppError('Contrato não encontrado.', 404);
    }

    return contract;
  }
}
