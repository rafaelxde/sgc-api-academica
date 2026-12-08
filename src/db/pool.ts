import 'dotenv/config';
import { Pool } from 'pg';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('Configure DATABASE_URL no arquivo .env.');

const address = new URL(databaseUrl);
if (!['postgres:', 'postgresql:'].includes(address.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(address.hostname)) {
  throw new Error('DATABASE_URL precisa apontar para um PostgreSQL local.');
}

export const pool = new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 3000 });
pool.on('error', error => console.error('Falha em uma conexão do PostgreSQL:', error.message));
