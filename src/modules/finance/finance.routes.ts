import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { cancel, create, edit, get, list, pay, summary } from './finance.controller.js';

const router = Router();
router.use(authMiddleware);
router.get('/', list);
router.get('/summary', summary);
router.post('/', create);
router.get('/:id', get);
router.patch('/:id', edit);
router.post('/:id/payment', pay);
router.post('/:id/cancel', cancel);

export default router;
