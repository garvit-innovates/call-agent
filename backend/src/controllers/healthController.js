import { getDatabaseStatus } from '../config/database.js';
import { getServiceReadiness } from '../config/env.js';
import { ExotelTelephonyProvider } from '../services/telephonyService.js';

export async function getHealth(_req, res) {
  const db = getDatabaseStatus();
  const services = getServiceReadiness();
  const exotelChecklist = new ExotelTelephonyProvider().getCapabilityChecklist();

  const status = db.connected ? 'ok' : 'degraded';

  res.status(db.connected ? 200 : 503).json({
    status,
    timestamp: new Date().toISOString(),
    database: db,
    services,
    exotel: exotelChecklist,
  });
}
