import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import {
  listServiceTypes,
  getServiceType,
  createServiceType,
  updateServiceType,
  updateServiceTypeStatus,
  listClientServices,
  getClientService,
  createClientService,
  updateClientService,
  updateClientServiceStatus,
} from './services.controller.js';

const router = Router();

// Todas as rotas exigem autenticação.
router.use(authMiddleware);

// Tipos de serviços.
router.get('/service-types', listServiceTypes);
router.post('/service-types', createServiceType);
router.get('/service-types/:id', getServiceType);
router.patch('/service-types/:id', updateServiceType);
router.patch('/service-types/:id/status', updateServiceTypeStatus);

// Serviços contratados.
router.get('/client-services', listClientServices);
router.post('/client-services', createClientService);
router.get('/client-services/:id', getClientService);
router.patch('/client-services/:id', updateClientService);
router.patch('/client-services/:id/status', updateClientServiceStatus);

export default router;
