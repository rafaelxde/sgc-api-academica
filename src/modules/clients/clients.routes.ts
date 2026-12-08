import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  listClients,
  getClient,
  createClient,
  updateClient,
  updateClientStatus,
} from './clients.controller.js';

import { getClientProfile } from './client-profile.controller.js';

const router = Router();

// Todas as rotas exigem autenticação.
router.use(authMiddleware);

// Listagem e cadastro.
router.get('/', listClients);
router.post('/', createClient);

// Consulta individual.
router.get('/:id', getClient);

// Edição e alteração de situação.
router.patch('/:id', updateClient);
router.patch('/:id/status', updateClientStatus);

router.get('/:id/profile', getClientProfile);

export default router;
