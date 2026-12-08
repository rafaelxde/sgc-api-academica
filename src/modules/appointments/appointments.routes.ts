import { Router, type Request } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { ServicesRepository } from '../services/services.repository.js';
import { ServicesService } from '../services/services.service.js';
import { AppointmentsRepository } from './appointments.repository.js';
import { appointmentId, editAppointment, listAppointments, newAppointment, normalizeAppointment } from './appointments.schema.js';
import { AppointmentsService } from './appointments.service.js';

const router = Router();
router.use(authMiddleware);

function service(req: Request) {
  if (!req.db) throw new Error('Contexto de banco indisponível.');
  return new AppointmentsService(new AppointmentsRepository(req.db), new ServicesService(new ServicesRepository(req.db)));
}

router.get('/', async (req, res) => {
  res.json({ status: 'success', ...await service(req).list(listAppointments.parse(req.query)) });
});
router.post('/', async (req, res) => {
  const data = await service(req).create(newAppointment.parse(normalizeAppointment(req.body)));
  res.status(201).json({ status: 'success', data });
});
router.get('/:id', async (req, res) => {
  res.json({ status: 'success', data: await service(req).get(appointmentId.parse(req.params).id) });
});
router.patch('/:id', async (req, res) => {
  const data = await service(req).edit(appointmentId.parse(req.params).id, editAppointment.parse(normalizeAppointment(req.body)));
  res.json({ status: 'success', data });
});
router.post('/:id/cancel', async (req, res) => {
  res.json({ status: 'success', data: await service(req).cancel(appointmentId.parse(req.params).id) });
});
router.post('/:id/convert', async (req, res) => {
  const input = z.record(z.string(), z.unknown()).parse(normalizeAppointment(req.body));
  const data = await service(req).convert(appointmentId.parse(req.params).id, input);
  res.status(201).json({ status: 'success', data });
});

export default router;
