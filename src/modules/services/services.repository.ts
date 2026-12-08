import { Database, Filter, searchPattern } from '../../db/database.js';
import type {
  ServiceType, CreateServiceTypeDTO, UpdateServiceTypeDTO, ListServiceTypesQuery,
  ClientService, CreateClientServiceDTO, UpdateClientServiceDTO, ListClientServicesQuery, ClientServiceStatus,
} from './services.types.js';

export class ServicesRepository {
  constructor(private readonly db: Database) {}

  findAllTypes({ page, limit, search, active }: ListServiceTypesQuery) {
    const filter = new Filter();
    if (active !== undefined) filter.add('active = ?', active);
    if (search?.trim()) {
      const pattern = searchPattern(search.trim());
      filter.add('name ILIKE ? OR category ILIKE ?', pattern, pattern);
    }
    return this.db.list<ServiceType>('service_types', filter, 'created_at DESC, id', page, limit);
  }

  findTypeById(id: string) {
    return this.db.find<ServiceType>('service_types', id);
  }

  createType(input: CreateServiceTypeDTO) {
    return this.db.insert<ServiceType>('service_types', input);
  }

  updateType(id: string, input: UpdateServiceTypeDTO) {
    return this.db.update<ServiceType>('service_types', input, new Filter().add('id = ?', id));
  }

  updateTypeStatus(id: string, active: boolean) {
    return this.db.update<ServiceType>('service_types', { active }, new Filter().add('id = ?', id));
  }

  async findTypeActive(id: string) {
    const type = await this.db.one<Pick<ServiceType, 'active'>>('SELECT active FROM public.service_types WHERE id = $1', [id]);
    return type?.active ?? null;
  }

  findAllContracts({ page, limit, client_id, service_type_id, status }: ListClientServicesQuery) {
    const filter = new Filter();
    if (client_id) filter.add('client_id = ?', client_id);
    if (service_type_id) filter.add('service_type_id = ?', service_type_id);
    if (status) filter.add('status = ?', status);
    return this.db.list<ClientService>('client_services', filter, 'created_at DESC, id', page, limit);
  }

  findContractById(id: string) {
    return this.db.find<ClientService>('client_services', id);
  }

  createContract(input: CreateClientServiceDTO) {
    return this.db.insert<ClientService>('client_services', input);
  }

  updateContract(id: string, input: UpdateClientServiceDTO) {
    return this.db.update<ClientService>('client_services', input, new Filter().add('id = ?', id));
  }

  updateContractStatus(id: string, status: ClientServiceStatus) {
    return this.db.update<ClientService>('client_services', { status }, new Filter().add('id = ?', id));
  }

  async findClientStatus(id: string) {
    const client = await this.db.one<{ status: string }>('SELECT status FROM public.clients WHERE id = $1', [id]);
    return client?.status ?? null;
  }
}
