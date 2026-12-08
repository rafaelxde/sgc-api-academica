import { createHash } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { Database } from '../db/database.js';
import { pool } from '../db/pool.js';
import { AppError } from '../utils/app-error.js';

export type User = { id: string; email: string };

declare global {
  namespace Express {
    interface Request {
      user?: User;
      db?: Database;
      sessionHash?: string;
    }
  }
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  const match = /^Bearer ([a-f0-9]{64})$/i.exec(req.get('authorization') ?? '');
  if (!match) throw new AppError('Informe um token de autenticação válido.', 401);

  const sessionHash = hashToken(match[1]);
  const { rows: [user] } = await pool.query<User>(
    'SELECT u.id, u.email FROM sgc_auth.sessions s JOIN sgc_auth.users u ON u.id = s.user_id ' +
    'WHERE s.token_hash = $1 AND s.expires_at > now()', [sessionHash],
  );
  if (!user) throw new AppError('Sessão inválida ou expirada.', 401);
  req.user = user;
  req.sessionHash = sessionHash;
  req.db = new Database(user.id);
  next();
}
