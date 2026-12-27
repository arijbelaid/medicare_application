import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middleware/auth.js';
import { validate, schemas } from '../middleware/validate.js';
import { diplomaUpload, requireDiploma } from '../middleware/upload.js';
import { requireAdminCode } from '../middleware/adminCode.js';
import * as a from '../controllers/account.controller.js';
import * as c from '../controllers/auth.controller.js';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false,
  message: { message: 'Trop de tentatives. Réessayez dans quelques minutes.' }
});

const r = Router();
r.post('/register', limiter, diplomaUpload, validate((req) => ['patient', 'doctor', 'admin'].includes(req.body?.role) ? schemas[req.body.role] : null), requireDiploma, requireAdminCode, c.register);
r.post('/login', limiter, validate(() => schemas.login), c.login);
r.post('/logout', authenticate, c.logout);
r.get('/me', authenticate, c.me);
r.get('/verify', authenticate, c.verify);
r.get('/doctors', authenticate, c.listDoctors);
r.post('/forgot-password', limiter, validate(() => schemas.forgot), a.forgotPassword);
r.post('/reset-password', limiter, validate(() => schemas.reset), a.resetPassword);
export default r;
