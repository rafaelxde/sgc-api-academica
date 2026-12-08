import { migrate } from '../src/db/migrate.js';
import { pool } from '../src/db/pool.js';

try {
  await migrate();
  console.log('Migrações aplicadas ao PostgreSQL local.');
} finally {
  await pool.end();
}
