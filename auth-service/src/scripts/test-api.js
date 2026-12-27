import { redis, saveResetToken } from '../redis.js';
// Test du backend : docker compose exec auth-service node src/scripts/test-api.js
import { createHash, randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { pool, query } from '../db/pool.js';

const API = `http://localhost:${config.port}/api/auth`;
const run = randomBytes(4).toString('hex');
const mail = (n) => `test-${run}-${n}@example.com`;
let failed = 0;

async function call(path, { method = 'POST', body, form, token } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: form || (body && JSON.stringify(body))
  });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}
const check = (label, res, expected) => {
  const ok = res.status === expected;
  if (!ok) failed++;
  console.log(`${ok ? 'OK    ' : 'ECHEC '} ${label}${ok ? '' : ` (reçu ${res.status} : ${res.message})`}`);
  return res;
};
const doctor = (email, file) => {
  const f = new FormData();
  Object.entries({ role: 'doctor', name: 'Dr. Test', email, password: 'secret123', phone: '71123456', specialty: 'ORL', licenseNumber: '1', city: 'Tunis', price: '60' }).forEach(([k, v]) => f.append(k, v));
  if (file) f.append('diploma', new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), 'd.pdf');
  return f;
};

try {
  const patient = { role: 'patient', name: 'Test', email: mail('p'), password: 'secret123', phone: '20123456', birthDate: '2000-01-01', gender: 'Femme', diseases: 'Asthme' };
  const p = check('Inscription patient', await call('/register', { body: patient }), 201);
  check('E-mail déjà utilisé refusé', await call('/register', { body: patient }), 409);
  check('Médecin sans diplôme refusé', await call('/register', { form: doctor(mail('d'), false) }), 400);
  check('Inscription médecin avec diplôme', await call('/register', { form: doctor(mail('d'), true) }), 201);
  check('Mauvais code administrateur refusé', await call('/register', { body: { role: 'admin', name: 'Test', email: mail('a'), password: 'secret123', adminCode: 'faux' } }), 403);
  check('Connexion', await call('/login', { body: { email: mail('p'), password: 'secret123' } }), 200);
  check('Mauvais mot de passe refusé', await call('/login', { body: { email: mail('p'), password: 'faux123' } }), 401);
  check('Vérification du JWT', await call('/verify', { method: 'GET', token: p.token }), 200);
  check('Accès sans jeton refusé', await call('/me', { method: 'GET' }), 401);
  check('Déconnexion', await call('/logout', { token: p.token }), 200);
  check('Jeton déconnecté refusé', await call('/me', { method: 'GET', token: p.token }), 401);
  check('Mot de passe oublié (adresse inconnue)', await call('/forgot-password', { body: { email: mail('inconnu') } }), 200);

  const token = randomBytes(32).toString('hex'); // lien simulé, pour ne pas dépendre de la messagerie
  await saveResetToken(p.user.id, createHash('sha256').update(token).digest('hex'));
  check('Réinitialisation avec le lien', await call('/reset-password', { body: { token, password: 'nouveau123' } }), 200);
  check('Lien utilisable une seule fois', await call('/reset-password', { body: { token, password: 'autre1234' } }), 400);
  check('Connexion avec le nouveau mot de passe', await call('/login', { body: { email: mail('p'), password: 'nouveau123' } }), 200);

} catch (err) {
  failed++;
  console.log('ECHEC ', err.message);
} finally {
  await query('DELETE FROM users WHERE email LIKE $1', [`test-${run}-%`]);
  await pool.end();
  await redis.quit();
}
console.log(failed ? `\n${failed} test(s) en échec.` : '\nTous les tests passent.');
process.exit(failed ? 1 : 0);
