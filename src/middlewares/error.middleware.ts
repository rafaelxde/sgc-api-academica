import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/app-error.js';

export function errorMiddleware(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Erros de validação dos dados.
  if (error instanceof ZodError) {
    res.status(400).json({
      status: 'error',
      message: 'Dados enviados inválidos.',
      errors: error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  // Erros controlados pela aplicação.
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      status: 'error',
      message: error.message,
      ...(error.code && { error: { code: error.code, message: error.message, details: error.details } }),
    });
    return;
  }

  // Conflitos e erros conhecidos do PostgreSQL.
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error
  ) {
    const code = error.code;

    if ((code === 'PT400' || code === 'PT404' || code === 'PT409') && 'message' in error) {
      res.status(Number(code.slice(2))).json({ status: 'error', message: error.message });
      return;
    }

    if (code === '23505') {
      res.status(409).json({
        status: 'error',
        message: 'Já existe um registro com esses dados.',
      });
      return;
    }

    if (code === '23503' || code === '23514') {
      res.status(409).json({
        status: 'error',
        message: 'A operação não pode ser realizada devido a uma restrição dos dados.',
      });
      return;
    }
  }

  // Erros inesperados.
  console.error('Erro interno na API:', error);

  res.status(500).json({
    status: 'error',
    message: 'Ocorreu um erro interno no servidor.',
  });
}
