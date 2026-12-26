import { Router } from 'express';

import { requireAuth } from '../middleware/auth.js';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import unitsRoutes from './units.routes.js';
import suppliersRoutes from './suppliers.routes.js';
import customersRoutes from './customers.routes.js';
import productsRoutes from './products.routes.js';
import warehousesRoutes from './warehouses.routes.js';
import uploadsRoutes from './uploads.routes.js';
import ordersRoutes from './orders.routes.js';
import paymentsRoutes from './payments.routes.js';
import containersRoutes from './containers.routes.js';
import stockRoutes from './stock.routes.js';
import movementsRoutes from './movements.routes.js';
import salesRoutes from './sales.routes.js';
import salePaymentsRoutes from './sale-payments.routes.js';
import auditRoutes from './audit.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import backupRoutes from './backup.routes.js';

// Module routers are mounted here as they are implemented.
// Planned: rates.

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);

router.use('/units', requireAuth, unitsRoutes);
router.use('/suppliers', requireAuth, suppliersRoutes);
router.use('/customers', requireAuth, customersRoutes);
router.use('/products', requireAuth, productsRoutes);
router.use('/warehouses', requireAuth, warehousesRoutes);
router.use('/uploads', requireAuth, uploadsRoutes);
router.use('/orders', requireAuth, ordersRoutes);
router.use('/payments', requireAuth, paymentsRoutes);
router.use('/containers', requireAuth, containersRoutes);
router.use('/stock', requireAuth, stockRoutes);
router.use('/movements', requireAuth, movementsRoutes);
router.use('/sales', requireAuth, salesRoutes);
router.use('/sale-payments', requireAuth, salePaymentsRoutes);
router.use('/audit', requireAuth, auditRoutes);
router.use('/dashboard', requireAuth, dashboardRoutes);
router.use('/backup', requireAuth, backupRoutes);

export default router;
