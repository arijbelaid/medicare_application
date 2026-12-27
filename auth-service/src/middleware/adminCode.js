import { createHash, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';

const digest = (s) => createHash('sha256').update(s).digest();

// L'inscription administrateur exige le code secret ADMIN_CODE (désactivée si non défini)
export function requireAdminCode(req, res, next) {
  if (req.body.role !== 'admin') return next();
  if (!config.adminCode || !timingSafeEqual(digest(req.body.adminCode), digest(config.adminCode))) {
    return res.status(403).json({ message: 'Code administrateur incorrect.' });
  }
  next();
}
