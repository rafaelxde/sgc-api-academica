import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { dateRange, inOrder, rangeMessage } from '../../utils/office-calendar.js';

const router = Router();

router.get('/', authMiddleware, async (req, res) => {
  const { from, to } = dateRange.refine(inOrder, rangeMessage).parse(req.query);
  if (!req.db) throw new Error('Contexto de banco indisponível.');
  const [result] = await req.db.query<{ data: unknown }>(
    'SELECT public.get_dashboard($1, $2) AS data', [from ?? null, to ?? null],
  );
  res.json({ status: 'success', data: result.data });
});

export default router;
