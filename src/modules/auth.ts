import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { authMiddleware, hashToken, type User } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/app-error.js';

const derive = promisify(scrypt);
const loginInput = z.strictObject({
  email: z.email().max(254).transform(value => value.toLowerCase()),
  password: z.string().min(1).max(256),
});

export async function passwordHash(password: string) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 64) as Buffer;
  return salt.toString('hex') + ':' + hash.toString('hex');
}

const router = Router();

router.post('/login', async (req, res) => {
  const { email, password } = loginInput.parse(req.body);
  const { rows: [account] } = await pool.query<User & { password_hash: string }>(
    'SELECT id, email, password_hash FROM sgc_auth.users WHERE email = $1', [email],
  );

  const [salt, digest] = (account?.password_hash ?? '00'.repeat(16) + ':' + '00'.repeat(64)).split(':');
  const provided = await derive(password, Buffer.from(salt, 'hex'), 64) as Buffer;
  if (!timingSafeEqual(provided, Buffer.from(digest, 'hex')) || !account) {
    throw new AppError('E-mail ou senha inválidos.', 401);
  }

  const token = randomBytes(32).toString('hex');
  await pool.query('DELETE FROM sgc_auth.sessions WHERE user_id = $1 AND expires_at <= now()', [account.id]);
  const { rows: [session] } = await pool.query<{ expires_at: Date }>(
    "INSERT INTO sgc_auth.sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '8 hours') RETURNING expires_at",
    [hashToken(token), account.id],
  );
  res.json({ status: 'success', data: {
    access_token: token, token_type: 'Bearer', expires_at: session.expires_at,
    user: { id: account.id, email: account.email },
  } });
});

router.get('/check', authMiddleware, (req, res) => {
  res.json({ status: 'success', message: 'Usuário autenticado com sucesso.', user: req.user });
});

router.post('/logout', authMiddleware, async (req, res) => {
  await pool.query('DELETE FROM sgc_auth.sessions WHERE token_hash = $1', [req.sessionHash]);
  res.sendStatus(204);
});

export default router;
