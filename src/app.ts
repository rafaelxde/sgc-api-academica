import express from 'express';
import helmet from 'helmet';
import { pool } from './db/pool.js';
import { authMiddleware } from './middlewares/auth.middleware.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import authRoutes from './modules/auth.js';
import clientsRoutes from './modules/clients/clients.routes.js';
import servicesRoutes from './modules/services/services.routes.js';
import financeRoutes from './modules/finance/finance.routes.js';
import { monthly } from './modules/finance/finance.controller.js';
import appointmentRoutes from './modules/appointments/appointments.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';

const app = express();

app.use(helmet());
app.use(express.json());

app.get('/api/v1/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'success', message: 'API do Sistema de Gestão Contábil disponível.' });
  } catch {
    res.status(503).json({ status: 'error', message: 'PostgreSQL indisponível.' });
  }
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/clients', clientsRoutes);
app.use('/api/v1/services', servicesRoutes);
app.use('/api/v1/financial-records', financeRoutes);
app.use('/api/v1/appointments', appointmentRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.post('/api/v1/client-services/:id/generate-monthly', authMiddleware, monthly);

app.use((_req, res) => res.status(404).json({ status: 'error', message: 'Rota não encontrada.' }));
app.use(errorMiddleware);

export default app;
