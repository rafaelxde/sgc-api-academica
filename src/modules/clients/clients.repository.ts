import { Database, Filter, searchPattern } from '../../db/database.js';
import type { Client, CreateClientDTO, UpdateClientDTO, ListClientsQuery } from './clients.types.js';

export class ClientsRepository {
  constructor(private readonly db: Database) {}

  async findAll({ page, limit, search, status }: ListClientsQuery) {
    const filter = new Filter();
    if (status) filter.add('status = ?', status);
    if (search?.trim()) {
      const term = search.trim();
      const pattern = searchPattern(term);
      const document = term.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (document) filter.add('name ILIKE ? OR email ILIKE ? OR document ILIKE ?', pattern, pattern, searchPattern(document));
      else filter.add('name ILIKE ? OR email ILIKE ?', pattern, pattern);
    }
    return this.db.list<Client>('clients', filter, 'created_at DESC, id', page, limit);
  }

  findById(id: string) {
    return this.db.find<Client>('clients', id);
  }

  create(input: CreateClientDTO) {
    return this.db.insert<Client>('clients', input);
  }

  update(id: string, input: UpdateClientDTO) {
    return this.db.update<Client>('clients', input, new Filter().add('id = ?', id));
  }

  updateStatus(id: string, status: 'ACTIVE' | 'INACTIVE') {
    return this.db.update<Client>('clients', { status }, new Filter().add('id = ?', id));
  }
}
