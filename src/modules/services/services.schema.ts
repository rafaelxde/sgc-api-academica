import { z } from 'zod';

const optionalText = (max: number) =>
  z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;

      const normalized = value.trim();
      return normalized === '' ? null : normalized;
    },
    z.string().max(max).nullable().optional(),
  );

const positiveAmount = z.number().positive();

const dateSchema = z.iso.date();

const uuidSchema = z.string().uuid();

// =====================================================
// TIPOS DE SERVIÇOS
// =====================================================

export const createServiceTypeSchema = z.object({
  name: z.string().trim().min(1).max(150),
  description: optionalText(1000),
  category: optionalText(100),
});

export const updateServiceTypeSchema = createServiceTypeSchema
  .partial();

export const updateServiceTypeStatusSchema = z.object({
  active: z.boolean(),
});

export const listServiceTypesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(150).optional(),
  active: z.enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export const serviceTypeIdSchema = z.object({
  id: uuidSchema,
});

// =====================================================
// SERVIÇOS CONTRATADOS
// =====================================================

const contractBase = {
  client_id: uuidSchema,
  service_type_id: uuidSchema,
};

export const createClientServiceSchema = z.discriminatedUnion(
  'billing_mode',
  [
    z.object({
      ...contractBase,
      billing_mode: z.literal('ONE_TIME'),
      total_amount: positiveAmount,
      due_date: dateSchema,
      entry_amount: z.null().optional(),
      monthly_amount: z.null().optional(),
      start_date: z.null().optional(),
      due_day: z.null().optional(),
    }),

    z.object({
      ...contractBase,
      billing_mode: z.literal('ENTRY_AND_MONTHLY'),
      entry_amount: positiveAmount,
      monthly_amount: positiveAmount,
      start_date: dateSchema,
      due_date: dateSchema,
      due_day: z.number().int().min(1).max(28),
      total_amount: z.null().optional(),
    }),

    z.object({
      ...contractBase,
      billing_mode: z.literal('MONTHLY'),
      monthly_amount: positiveAmount,
      start_date: dateSchema,
      due_day: z.number().int().min(1).max(28),
      total_amount: z.null().optional(),
      entry_amount: z.null().optional(),
      due_date: z.null().optional(),
    }),
  ],
);

export const updateClientServiceSchema = z.object({
  billing_mode: z.enum([
    'ONE_TIME',
    'ENTRY_AND_MONTHLY',
    'MONTHLY',
  ]).optional(),
  total_amount: positiveAmount.nullable().optional(),
  entry_amount: positiveAmount.nullable().optional(),
  monthly_amount: positiveAmount.nullable().optional(),
  start_date: dateSchema.nullable().optional(),
  due_date: dateSchema.nullable().optional(),
  due_day: z.number().int().min(1).max(28).nullable().optional(),
});

export const updateClientServiceStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELED']),
});

export const listClientServicesSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  client_id: uuidSchema.optional(),
  service_type_id: uuidSchema.optional(),
  status: z.enum(['ACTIVE', 'COMPLETED', 'CANCELED']).optional(),
});

export const clientServiceIdSchema = z.object({
  id: uuidSchema,
});
