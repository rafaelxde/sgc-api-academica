import { z } from 'zod';
import { pool } from '../src/db/pool.js';
import { passwordHash } from '../src/modules/auth.js';

const demo = z.object({ DEMO_EMAIL: z.email().max(254), DEMO_PASSWORD: z.string().min(8).max(256) });

try {
  const { DEMO_EMAIL, DEMO_PASSWORD } = demo.parse(process.env);
  const { rowCount } = await pool.query(
    'INSERT INTO sgc_auth.users (email, password_hash) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING',
    [DEMO_EMAIL.toLowerCase(), await passwordHash(DEMO_PASSWORD)],
  );
  console.log(rowCount ? 'Usuário acadêmico criado.' : 'Usuário acadêmico já existe.');
} finally {
  await pool.end();
}
