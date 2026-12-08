import { ClientsRepository } from './clients.repository.js';
import { AppError } from '../../utils/app-error.js';

import type {
  CreateClientDTO,
  UpdateClientDTO,
  ListClientsQuery,
  ClientStatus,
} from './clients.types.js';

export class ClientsService {
  constructor(
    private readonly repository: ClientsRepository
  ) {}

  async list(query: ListClientsQuery) {
    return this.repository.findAll(query);
  }

  async findById(id: string) {
    const client = await this.repository.findById(id);

    if (!client) {
      throw new AppError('Cliente não encontrado.', 404);
    }

    return client;
  }

  async create(input: CreateClientDTO) {
    return this.repository.create(input);
  }

  async update(id: string, input: UpdateClientDTO) {
    const client = await this.repository.update(id, input);

    if (!client) {
      throw new AppError('Cliente não encontrado.', 404);
    }

    return client;
  }

  async updateStatus(id: string, status: ClientStatus) {
    const client = await this.repository.updateStatus(id, status);

    if (!client) {
      throw new AppError('Cliente não encontrado.', 404);
    }

    return client;
  }
}
