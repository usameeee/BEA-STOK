import { env } from '../config/env.js';
import { RECORD_STATUS, WAREHOUSE_TYPES } from '../config/constants.js';
import { User } from '../models/User.js';
import { Unit } from '../models/Unit.js';
import { Warehouse } from '../models/Warehouse.js';
import { logger } from '../utils/logger.js';

// Single-user MVP: create the default account once, only if it does not exist.
export async function ensureDefaultUser() {
  const username = env.adminUsername.trim().toLowerCase();
  const password = env.adminPassword;

  if (!username || !password) return;

  const existing = await User.findOne({ username });
  if (existing) return;

  await User.create({
    username,
    passwordHash: await User.hashPassword(password),
    displayName: env.adminDisplayName,
  });

  logger.info(`Default user "${username}" created.`);
}

const DEFAULT_UNITS = [
  { code: 'pcs', labelFr: 'Pièce', labelAr: 'قطعة', isDecimal: false },
  { code: 'box', labelFr: 'Boîte', labelAr: 'علبة', isDecimal: false },
  { code: 'carton', labelFr: 'Carton', labelAr: 'كرتون', isDecimal: false },
  { code: 'kg', labelFr: 'Kilogramme', labelAr: 'كيلوغرام', isDecimal: true },
  { code: 'meter', labelFr: 'Mètre', labelAr: 'متر', isDecimal: true },
  { code: 'sac', labelFr: 'Sac', labelAr: 'كيس', isDecimal: false },
  { code: 'sachet', labelFr: 'Sachet', labelAr: 'كيس صغير', isDecimal: false },
  { code: 'paquet', labelFr: 'Paquet', labelAr: 'حزمة', isDecimal: false },
  { code: 'douzaine', labelFr: 'Douzaine', labelAr: 'دستة', isDecimal: false },
  { code: 'palette', labelFr: 'Palette', labelAr: 'طبلية', isDecimal: false },
  { code: 'caisse', labelFr: 'Caisse', labelAr: 'قفص', isDecimal: false },
  { code: 'rouleau', labelFr: 'Rouleau', labelAr: 'لفة', isDecimal: false },
  { code: 'ensemble', labelFr: 'Ensemble', labelAr: 'طقم', isDecimal: false },
  { code: 'bidon', labelFr: 'Bidon', labelAr: 'بيدون', isDecimal: false },
  { code: 'bouteille', labelFr: 'Bouteille', labelAr: 'قنينة', isDecimal: false },
  { code: 'litre', labelFr: 'Litre', labelAr: 'لتر', isDecimal: true },
  { code: 'gramme', labelFr: 'Gramme', labelAr: 'غرام', isDecimal: true },
  { code: 'tonne', labelFr: 'Tonne', labelAr: 'طن', isDecimal: true },
  { code: 'm2', labelFr: 'Mètre carré', labelAr: 'متر مربع', isDecimal: true },
  { code: 'm3', labelFr: 'Mètre cube', labelAr: 'متر مكعب', isDecimal: true },
];

const DEFAULT_WAREHOUSES = [
  {
    nameFr: 'Grand dépôt',
    nameAr: 'المخزن الكبير',
    type: WAREHOUSE_TYPES.main,
    isDefaultReceiving: true,
  },
  {
    nameFr: 'Dépôt de vente',
    nameAr: 'مخزن البيع',
    type: WAREHOUSE_TYPES.sales,
    isDefaultReceiving: false,
  },
];

// Reference data the app relies on: measurement units and the two default warehouses.
export async function ensureDefaultData() {
  for (const unit of DEFAULT_UNITS) {
    await Unit.updateOne(
      { code: unit.code },
      { $setOnInsert: unit },
      { upsert: true },
    );
  }

  for (const warehouse of DEFAULT_WAREHOUSES) {
    await Warehouse.updateOne(
      { type: warehouse.type, status: RECORD_STATUS.active },
      { $setOnInsert: warehouse },
      { upsert: true },
    );
  }

  logger.info('Default units and warehouses ensured.');
}
