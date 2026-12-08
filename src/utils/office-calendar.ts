import { z } from 'zod';

const officeDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Fortaleza' });
export const todayAtOffice = () => officeDate.format(new Date());

export function shiftDay(date: string, offset: number) {
  const utc = new Date(date + 'T12:00:00Z');
  utc.setUTCDate(utc.getUTCDate() + offset);
  return utc.toISOString().slice(0, 10);
}

export const dateRange = z.object({ from: z.iso.date().optional(), to: z.iso.date().optional() });
export const inOrder = ({ from, to }: { from?: string; to?: string }) => !from || !to || from <= to;
export const rangeMessage = 'A data inicial deve ser anterior ou igual à data final.';
export const paging = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export function pageResult<T>(data: T[], count: number | null, page: number, limit: number) {
  const total = count ?? 0;
  return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}
