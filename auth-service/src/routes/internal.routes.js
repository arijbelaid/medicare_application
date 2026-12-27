// Routes réservées aux autres microservices (clé partagée), non exposées par Nginx
import { Router } from 'express';
import { config } from '../config.js';
import * as c from '../controllers/auth.controller.js';

const r = Router();
r.use((req, res, next) => (config.internalKey && req.get('x-internal-key') === config.internalKey ? next() : res.status(403).json({ message: 'Accès refusé.' })));
r.get('/users', c.listUsers);
r.get('/users/:id/diploma', c.getDiploma);
r.patch('/users/:id', c.updateUser);
r.put('/users/:id/profile', c.updateProfile);
r.get('/patients', c.requireApprovedDoctor, c.listPatients);
r.post('/patients', c.requireApprovedDoctor, c.createPatient);
r.put('/patients/:id', c.requireApprovedDoctor, c.updatePatient);
r.delete('/patients/:id', c.requireApprovedDoctor, c.deletePatient);
r.delete('/users/:id', c.deleteUser);
export default r;
