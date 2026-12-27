// Test du microservice 2 : docker compose exec auth-service node src/scripts/test-users.js
import { randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { pool, query } from '../db/pool.js';
import { signToken } from '../controllers/auth.controller.js';

const AUTH = `http://localhost:${config.port}/api/auth`;
const USERS = `${process.env.USER_SERVICE_URL || 'http://user-service:3002'}/api/users`;
const run = randomBytes(4).toString('hex');
const mail = (n) => `test-${run}-${n}@example.com`;
let failed = 0;

async function call(url, { method = 'GET', body, form, token } = {}) {
  const res = await fetch(url, { method, headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) }, body: form || (body && JSON.stringify(body)) });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}
const check = (label, res, expected) => {
  const ok = res.status === expected;
  if (!ok) failed++;
  console.log(`${ok ? 'OK    ' : 'ECHEC '} ${label}${ok ? '' : ` (reçu ${res.status})`}`);
  return res.data;
};

try {
  const f = new FormData();
  Object.entries({ role: 'doctor', name: 'Dr. Test', email: mail('d'), password: 'secret123', phone: '71123456', specialty: 'ORL', licenseNumber: '1', city: 'Tunis', price: '60' }).forEach(([k, v]) => f.append(k, v));
  f.append('diploma', new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), 'd.pdf');
  const d = check('Inscription médecin', await call(`${AUTH}/register`, { method: 'POST', form: f }), 201);
  const p = check('Inscription patient', await call(`${AUTH}/register`, { method: 'POST', body: { role: 'patient', name: 'Test', email: mail('p'), password: 'secret123', phone: '20123456', birthDate: '2000-01-01', gender: 'Femme' } }), 201);
  // administrateur de test temporaire
  await query("INSERT INTO users (name, email, password_hash, role) VALUES ('Test admin', $1, 'x', 'admin')", [mail('a')]);
  const a = (await query('SELECT * FROM users WHERE email = $1', [mail('a')])).rows[0];
  const admin = signToken(a);

  check('Médecin non validé : patients refusés', await call(`${USERS}/patients`, { token: d.token }), 403);
  check('Patient : liste des comptes refusée', await call(USERS, { token: p.token }), 403);
  check('Admin : liste des comptes', await call(USERS, { token: admin }), 200);
  check('Admin : valide le médecin', await call(`${USERS}/${d.user.id}`, { method: 'PATCH', token: admin, body: { status: 'approved' } }), 204);
  check('Médecin validé : liste des patients', await call(`${USERS}/patients`, { token: d.token }), 200);
  const np = { name: 'Ajout', email: mail('n'), phone: '23123456', birthDate: '1990-01-01', gender: 'Homme' };
  const created = check('Médecin : ajoute un patient', await call(`${USERS}/patients`, { method: 'POST', token: d.token, body: np }), 201);
  const sick = check('Médecin : enregistre les maladies', await call(`${USERS}/patients/${created.id}`, { method: 'PUT', token: d.token, body: { ...np, diseases: ['Asthme', 'Migraine'] } }), 200);
  check('Les maladies sont enregistrées', { status: sick?.diseases === 'Asthme, Migraine' ? 200 : 500 }, 200);
  check('Médecin : modifie un patient', await call(`${USERS}/patients/${created.id}`, { method: 'PUT', token: d.token, body: { ...np, name: 'Modifié' } }), 200);
  check('Médecin : ne peut pas modifier un non-patient', await call(`${USERS}/patients/${d.user.id}`, { method: 'PUT', token: d.token, body: np }), 404);
  check('Médecin : supprime un patient', await call(`${USERS}/patients/${created.id}`, { method: 'DELETE', token: d.token }), 204);
  await query("UPDATE users SET diseases = 'Asthme' WHERE id = $1", [p.user.id]);
  const edited = check('Admin : modifie les coordonnées', await call(`${USERS}/${p.user.id}/profile`, { method: 'PUT', token: admin, body: { name: 'Corrigé', phone: '24123456', birthDate: '2000-01-01', gender: 'Femme' } }), 200);
  check('Les antécédents sont conservés', { status: edited?.diseases === 'Asthme' ? 200 : 500 }, 200);
  check('Admin : téléchargement du diplôme', await call(`${USERS}/${d.user.id}/diploma`, { token: admin }), 200);
  check('Patient : modifie son compte', await call(`${USERS}/me`, { method: 'PUT', token: p.token, body: { name: 'Nouveau', phone: '22123456', birthDate: '2000-01-01', gender: 'Femme', role: 'admin' } }), 200);
  check('Le rôle reste inchangé', await call(USERS, { token: p.token }), 403);
  check('Admin : désactive le patient', await call(`${USERS}/${p.user.id}`, { method: 'PATCH', token: admin, body: { active: false } }), 204);
  check('Compte désactivé bloqué', await call(`${AUTH}/me`, { token: p.token }), 401);
  check('Admin : pas d’action sur lui-même', await call(`${USERS}/${a.id}`, { method: 'DELETE', token: admin }), 400);
  check('Admin : supprime le patient', await call(`${USERS}/${p.user.id}`, { method: 'DELETE', token: admin }), 204);
  check('Médecin : supprime son compte', await call(`${USERS}/me`, { method: 'DELETE', token: d.token }), 204);
} catch (err) {
  failed++;
  console.log('ECHEC ', err.message);
} finally {
  await query('DELETE FROM users WHERE email LIKE $1', [`test-${run}-%`]);
  await pool.end();
}
console.log(failed ? `\n${failed} test(s) en échec.` : '\nTous les tests passent.');
process.exit(failed ? 1 : 0);
