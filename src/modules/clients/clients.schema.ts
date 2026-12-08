import { z } from 'zod';

const optionalText = (max: number) =>
  z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      return value.trim() || null;
    },
    z.string().max(max).nullable().optional()
  );

const phoneSchema = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value;

    const normalized = value.trim();

    return normalized || null;
  },
  z.string()
    .max(30)
    .regex(
      /^(?:\+55\s?)?(?:\([1-9]\d\)|[1-9]\d)[\s.-]?(?:[2-5]\d{3}|9\d{4})[\s.-]?\d{4}$/,
      'Informe um telefone brasileiro válido com DDD.'
    )
    .nullable()
    .optional()
);
function isValidCPF(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) {
    return false;
  }

  const calculateDigit = (base: string, factor: number) => {
    const sum = [...base].reduce(
      (total, digit, index) =>
        total + Number(digit) * (factor - index),
      0
    );

    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };

  const firstDigit = calculateDigit(cpf.slice(0, 9), 10);
  const secondDigit = calculateDigit(cpf.slice(0, 9) + firstDigit, 11);

  return cpf.endsWith(`${firstDigit}${secondDigit}`);
}

function calculateCNPJDigit(base: string): number {
  const weights = base.length === 12
    ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  const sum = [...base].reduce(
    (total, character, index) =>
      total + (character.charCodeAt(0) - 48) * weights[index],
    0
  );

  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

function isValidCNPJ(cnpj: string): boolean {
  if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj)) {
    return false;
  }

  if (/^(\d)\1{13}$/.test(cnpj)) {
    return false;
  }

  const firstDigit = calculateCNPJDigit(cnpj.slice(0, 12));
  const secondDigit = calculateCNPJDigit(
    cnpj.slice(0, 12) + firstDigit
  );

  return cnpj.endsWith(`${firstDigit}${secondDigit}`);
}

const documentSchema = z.preprocess(
  (value) => {
    if (typeof value !== 'string') return value;

    const normalized = value
      .trim()
      .toUpperCase()
      .replace(/[.\-/\s]/g, '');

    return normalized || null;
  },
  z.string()
    .refine(
      (value) =>
        isValidCPF(value) || isValidCNPJ(value),
      'Informe um CPF ou CNPJ válido.'
    )
    .nullable()
    .optional()
);

export const createClientSchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório.').max(150),
  document: documentSchema,
  email: z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      return value.trim() || null;
    },
    z.string().email('E-mail inválido.').nullable().optional()
  ),
  phone: phoneSchema,
  address: optionalText(255),
  notes: optionalText(2000),
});

export const updateClientSchema = createClientSchema.partial();

export const updateClientStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

export const listClientsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const clientIdSchema = z.object({
  id: z.string().uuid('Identificador de cliente inválido.'),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
export type UpdateClientStatusInput = z.infer<typeof updateClientStatusSchema>;
export type ListClientsInput = z.infer<typeof listClientsSchema>;
