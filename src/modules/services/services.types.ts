export type BillingMode =
  | 'ONE_TIME'
  | 'ENTRY_AND_MONTHLY'
  | 'MONTHLY';

export type ClientServiceStatus =
  | 'ACTIVE'
  | 'COMPLETED'
  | 'CANCELED';

export interface ServiceType {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  category: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateServiceTypeDTO {
  name: string;
  description?: string | null;
  category?: string | null;
}

export interface UpdateServiceTypeDTO {
  name?: string;
  description?: string | null;
  category?: string | null;
}

export interface ListServiceTypesQuery {
  page: number;
  limit: number;
  search?: string;
  active?: boolean;
}

export interface ClientService {
  id: string;
  owner_id: string;
  client_id: string;
  service_type_id: string;
  billing_mode: BillingMode;
  total_amount: number | null;
  entry_amount: number | null;
  monthly_amount: number | null;
  start_date: string | null;
  due_date: string | null;
  due_day: number | null;
  status: ClientServiceStatus;
  appointment_id: string | null;
  created_at: string;
  updated_at: string;
}

export type CreateClientServiceDTO =
  | {
      client_id: string;
      service_type_id: string;
      billing_mode: 'ONE_TIME';
      total_amount: number;
      due_date: string;
      entry_amount?: null;
      monthly_amount?: null;
      start_date?: null;
      due_day?: null;
    }
  | {
      client_id: string;
      service_type_id: string;
      billing_mode: 'ENTRY_AND_MONTHLY';
      entry_amount: number;
      monthly_amount: number;
      start_date: string;
      due_date: string;
      due_day: number;
      total_amount?: null;
    }
  | {
      client_id: string;
      service_type_id: string;
      billing_mode: 'MONTHLY';
      monthly_amount: number;
      start_date: string;
      due_day: number;
      total_amount?: null;
      entry_amount?: null;
      due_date?: null;
    };

export type UpdateClientServiceDTO = Partial<
  Pick<
    ClientService,
    | 'billing_mode'
    | 'total_amount'
    | 'entry_amount'
    | 'monthly_amount'
    | 'start_date'
    | 'due_date'
    | 'due_day'
  >
>;

export interface ListClientServicesQuery {
  page: number;
  limit: number;
  client_id?: string;
  service_type_id?: string;
  status?: ClientServiceStatus;
}
