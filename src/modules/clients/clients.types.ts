export type ClientStatus = 'ACTIVE' | 'INACTIVE';

export interface Client {
  id: string;
  owner_id: string;
  name: string;
  document: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  status: ClientStatus;
  created_at: string;
  updated_at: string;
}

export interface CreateClientDTO {
  name: string;
  document?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
}

export interface UpdateClientDTO {
  name?: string;
  document?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
}

export interface ListClientsQuery {
  page: number;
  limit: number;
  search?: string;
  status?: ClientStatus;
}
