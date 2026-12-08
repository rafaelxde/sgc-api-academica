import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import type { Pool } from 'pg';

const seedPassword = 'SenhaDeTeste-123';
const marker = randomUUID();
const users = [0, 1].map(index => ({ email: 'teste-' + marker + '-' + index + '@example.test', id: '' }));
let app: Express;
let pool: Pool;
let token = '';
let otherToken = '';

const path = (route: string) => '/api/v1' + route;
const authorized = (route: string, session = token) => request(app).get(path(route)).auth(session, { type: 'bearer' });
const post = (route: string, data: object = {}) => request(app).post(path(route)).auth(token, { type: 'bearer' }).send(data);
const patch = (route: string, data: object) => request(app).patch(path(route)).auth(token, { type: 'bearer' }).send(data);

beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Configure TEST_DATABASE_URL para um banco PostgreSQL local de teste.');
  process.env.DATABASE_URL = url;
  const { migrate } = await import('../src/db/migrate.js');
  app = (await import('../src/app.js')).default;
  pool = (await import('../src/db/pool.js')).pool;
  await migrate();
  const { passwordHash } = await import('../src/modules/auth.js');
  for (const user of users) {
    const { rows } = await pool.query<{ id: string }>(
      'INSERT INTO sgc_auth.users (email, password_hash) VALUES ($1, $2) RETURNING id',
      [user.email, await passwordHash(seedPassword)],
    );
    user.id = rows[0].id;
  }
  token = (await login(users[0].email)).body.data.access_token;
  otherToken = (await login(users[1].email)).body.data.access_token;
});

afterAll(async () => {
  if (!pool) return;
  const ids = users.map(user => user.id).filter(Boolean);
  try {
    if (ids.length) {
      for (const table of ['financial_records', 'client_services', 'appointments', 'service_types', 'clients']) {
        await pool.query('DELETE FROM public.' + table + ' WHERE owner_id = ANY($1::uuid[])', [ids]);
      }
      await pool.query('DELETE FROM sgc_auth.users WHERE id = ANY($1::uuid[])', [ids]);
    }
  } finally {
    await pool.end();
  }
});

function login(email: string, password = seedPassword) {
  return request(app).post(path('/auth/login')).send({ email, password });
}

async function client(name: string) {
  const response = await post('/clients', { name }).expect(201);
  return response.body.data;
}

async function service(name: string) {
  const response = await post('/services/service-types', { name }).expect(201);
  return response.body.data;
}

async function monthlyContract(name: string) {
  const c = await client(name);
  const s = await service(name);
  const response = await post('/services/client-services', {
    client_id: c.id, service_type_id: s.id, billing_mode: 'ENTRY_AND_MONTHLY',
    entry_amount: 40, monthly_amount: 120.75, due_date: '2030-07-02',
    start_date: '2030-07-01', due_day: 10,
  }).expect(201);
  return { c, s, contract: response.body.data };
}

describe('Sistema de Gestão Contábil no PostgreSQL local', () => {
  it('verifica o banco e exige sessão válida, com logout que revoga o token', async () => {
    await request(app).get(path('/health')).expect(200);
    await request(app).get(path('/dashboard')).expect(401);
    await login(users[0].email, 'incorreta').then(response => expect(response.status).toBe(401));
    const { body } = await login(users[0].email).expect(200);
    const session = body.data.access_token;
    await authorized('/auth/check', session).expect(200);
    await request(app).post(path('/auth/logout')).auth(session, { type: 'bearer' }).expect(204);
    await authorized('/auth/check', session).expect(401);
  });

  it('M01: cadastra, pesquisa literalmente, pagina, edita e inativa um cliente', async () => {
    const c = await client('Empresa 100% fictícia');
    await client('Empresa sem percentual');
    const { body } = await authorized('/clients').query({ search: '%', page: 1, limit: 1 }).expect(200);
    expect(body.data.map((row: { id: string }) => row.id)).toEqual([c.id]);
    expect(body.pagination.total).toBe(1);
    const empty = await authorized('/clients').query({ search: '%', page: 2, limit: 1 }).expect(200);
    expect(empty.body.pagination.total).toBe(1);
    expect(empty.body.data).toEqual([]);
    await patch('/clients/' + c.id, { notes: 'Editado localmente' }).expect(200);
    await patch('/clients/' + c.id + '/status', { status: 'INACTIVE' }).expect(200);
    await authorized('/clients/' + c.id).expect(200).expect(result => expect(result.body.data.status).toBe('INACTIVE'));
    await authorized('/clients/' + c.id, otherToken).expect(404);
  });

  it('M02: administra o catálogo, cria contratos e filtra por cliente ou situação', async () => {
    const { c, s, contract } = await monthlyContract('Assessoria simulada');
    await patch('/services/service-types/' + s.id, { category: 'Contábil' }).expect(200);
    const match = await authorized('/services/service-types').query({ search: 'Contábil', active: 'true' }).expect(200);
    expect(match.body.data.some((row: { id: string }) => row.id === s.id)).toBe(true);
    await patch('/services/service-types/' + s.id + '/status', { active: false }).expect(200);
    await patch('/services/client-services/' + contract.id + '/status', { status: 'COMPLETED' }).expect(200);
    const contracts = await authorized('/services/client-services').query({ client_id: c.id, status: 'COMPLETED' }).expect(200);
    expect(contracts.body.data.map((row: { id: string }) => row.id)).toEqual([contract.id]);
  });

  it('M03: gera a entrada e uma só mensalidade, rejeita pagamento parcial e registra quitação', async () => {
    const { c, contract } = await monthlyContract('Financeiro simulado');
    const entry = await authorized('/financial-records').query({ client_id: c.id }).expect(200);
    expect(entry.body.data.map((row: { amount: number }) => row.amount)).toEqual([40]);
    const route = '/client-services/' + contract.id + '/generate-monthly';
    const [a, b] = await Promise.all([
      post(route, { competence: '2030-07' }).expect(200),
      post(route, { competence: '2030-07' }).expect(200),
    ]);
    expect(a.body.data.id).toBe(b.body.data.id);
    expect(a.body.data.due_date).toBe('2030-07-10');
    const financial = '/financial-records/' + a.body.data.id;
    await post(financial + '/payment', { payment_method: 'PIX', amount: '10.00' }).expect(409);
    const payment = await post(financial + '/payment', { payment_method: 'PIX' }).expect(200);
    expect(payment.body.data).toMatchObject({ status: 'PAID', paid_amount: 120.75 });
    await expect(authorized(financial, otherToken).expect(404)).resolves.toBeDefined();
  });

  it('M04: bloqueia sobreposição, aceita adjacência, converte e preserva o vínculo', async () => {
    const create = (title: string, start: string, end: string) => post('/appointments', {
      title, start_at: '2030-07-15T' + start + ':00-03:00', end_at: '2030-07-15T' + end + ':00-03:00',
    });
    const first = await create('Compromisso sem cliente', '09:00', '10:00').expect(201);
    const conflict = await create('Sobreposto', '09:30', '10:30').expect(409);
    expect(conflict.body.error.code).toBe('APPOINTMENT_CONFLICT');
    const second = await create('Adjacente', '10:00', '11:00').expect(201);
    await patch('/appointments/' + second.body.data.id, { start_at: '2030-07-15T09:30:00-03:00' }).expect(409);
    const unchanged = await authorized('/appointments/' + second.body.data.id).expect(200);
    expect(new Date(unchanged.body.data.start_at).toISOString()).toBe('2030-07-15T13:00:00.000Z');
    const c = await client('Conversão exemplo');
    const s = await service('Consultoria exemplo');
    const appointmentPath = '/appointments/' + first.body.data.id;
    const converted = await post(appointmentPath + '/convert', {
      client_id: c.id, service_type_id: s.id, billing_mode: 'ONE_TIME', total_amount: 80, due_date: '2030-07-20',
    }).expect(201);
    expect(converted.body.data.appointment_id).toBe(first.body.data.id);
    const original = await authorized(appointmentPath).expect(200);
    expect(original.body.data.status).toBe('DONE');
    const finance = await authorized('/financial-records').query({ client_id: c.id }).expect(200);
    expect(finance.body.data[0].client_service_id).toBe(converted.body.data.id);
  });

  it('M05: agrega indicadores e mantém a paginação da ficha independente', async () => {
    const { c } = await monthlyContract('Cliente para ficha');
    for (const amount of [20, 35]) {
      await post('/financial-records', { type: 'INCOME', description: 'Exemplo ficha', client_id: c.id, amount, due_date: '2030-07-25' }).expect(201);
    }
    await post('/appointments', {
      client_id: c.id, title: 'Agenda da ficha', start_at: '2030-07-16T10:00:00-03:00', end_at: '2030-07-16T11:00:00-03:00',
    }).expect(201);
    const dashboard = await authorized('/dashboard').query({ from: '2030-07-01', to: '2030-07-31' }).expect(200);
    expect(dashboard.body.data.finance.pending).toBeGreaterThanOrEqual(95);
    const empty = await authorized('/dashboard', otherToken).expect(200);
    expect(empty.body.data.clients.total).toBe(0);
    const profile = await authorized('/clients/' + c.id + '/profile').query({ financial_page: 2, financial_limit: 1 }).expect(200);
    expect(profile.body.data.services.pagination.page).toBe(1);
    expect(profile.body.data.financial_records.pagination).toMatchObject({ page: 2, total: 3 });
    expect(profile.body.data.appointments.data[0].title).toBe('Agenda da ficha');
    await authorized('/clients/' + c.id + '/profile', otherToken).expect(404);
  });
});
