import type { QueryResultRow } from 'pg';
import { pageResult } from '../utils/office-calendar.js';
import { pool } from './pool.js';

type Table = 'clients' | 'service_types' | 'client_services' | 'financial_records' | 'appointments';

function identifier(value: string) {
  if (!/^[a-z][a-z0-9_]*$/.test(value)) throw new Error('Identificador SQL inválido.');
  return '"' + value + '"';
}

export function searchPattern(term: string) {
  return '%' + term.replace(/[\\%_]/g, character => '\\' + character) + '%';
}

export class Filter {
  readonly values: unknown[] = [];
  private readonly clauses: string[] = [];

  // Os fragmentos são estáticos. Cada "?" recebe um argumento separado do SQL.
  add(fragment: string, ...values: unknown[]) {
    const slots = fragment.match(/\?/g)?.length ?? 0;
    if (slots !== values.length) throw new Error('Parâmetros SQL incompatíveis.');
    let index = 0;
    const clause = fragment.replace(/\?/g, () => {
      this.values.push(values[index++]);
      return '$' + this.values.length;
    });
    this.clauses.push('(' + clause + ')');
    return this;
  }

  get sql() {
    return this.clauses.length ? ' WHERE ' + this.clauses.join(' AND ') : '';
  }
}

export class Database {
  constructor(private readonly userId: string) {}

  async query<T extends QueryResultRow>(sql: string, values: unknown[] = []) {
    const connection = await pool.connect();
    let reusable = true;
    try {
      await connection.query('BEGIN');
      await connection.query('SET LOCAL ROLE sgc_access');
      await connection.query("SELECT set_config('sgc.user_id', $1, true)", [this.userId]);
      const result = await connection.query<T>(sql, values);
      await connection.query('COMMIT');
      return result.rows;
    } catch (error) {
      try { await connection.query('ROLLBACK'); }
      catch { reusable = false; }
      throw error;
    } finally {
      connection.release(!reusable);
    }
  }

  async one<T>(sql: string, values: unknown[] = []): Promise<T | null> {
    const [row] = await this.query<{ data: T }>(
      'SELECT to_jsonb(result) AS data FROM (' + sql + ') AS result', values,
    );
    return row?.data ?? null;
  }

  find<T>(table: Table, id: string) {
    return this.one<T>('SELECT * FROM public.' + table + ' WHERE id = $1', [id]);
  }

  async insert<T>(table: Table, input: object): Promise<T> {
    const fields = Object.entries(input).filter(([, value]) => value !== undefined);
    const columns = fields.map(([field]) => identifier(field)).join(', ');
    const markers = fields.map((_, index) => '$' + (index + 1)).join(', ');
    const values = fields.map(([, value]) => value);
    const [inserted] = await this.query<{ data: T }>(
      'WITH result AS (INSERT INTO public.' + table + ' (' + columns + ') VALUES (' + markers +
      ') RETURNING *) SELECT to_jsonb(result) AS data FROM result', values,
    );
    return inserted.data;
  }

  async update<T>(table: Table, input: object, filter: Filter): Promise<T | null> {
    const fields = Object.entries(input).filter(([, value]) => value !== undefined);
    if (!filter.sql || !fields.length) throw new Error('Atualização SQL incompleta.');
    const sets = fields.map(([field], index) => identifier(field) + ' = $' + (filter.values.length + index + 1));
    const [updated] = await this.query<{ data: T }>(
      'WITH result AS (UPDATE public.' + table + ' SET ' + sets.join(', ') + filter.sql +
      ' RETURNING *) SELECT to_jsonb(result) AS data FROM result',
      [...filter.values, ...fields.map(([, value]) => value)],
    );
    return updated?.data ?? null;
  }

  async list<T>(table: Table, filter: Filter, order: 'created_at DESC, id' | 'start_at, id', page: number, limit: number) {
    const limitIndex = filter.values.length + 1;
    const [result] = await this.query<{ data: T[]; total: number }>(
      'WITH filtered AS (SELECT * FROM public.' + table + filter.sql + ') ' +
      "SELECT coalesce((SELECT jsonb_agg(to_jsonb(items) ORDER BY " + order + ") FROM " +
      '(SELECT * FROM filtered ORDER BY ' + order + ' LIMIT $' + limitIndex + ' OFFSET $' + (limitIndex + 1) +
      ") AS items), '[]'::jsonb) AS data, (SELECT count(*)::int FROM filtered) AS total",
      [...filter.values, limit, (page - 1) * limit],
    );
    return pageResult(result.data, result.total, page, limit);
  }
}
