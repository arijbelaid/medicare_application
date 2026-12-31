// Test du microservice 3 : docker compose exec auth-service node src/scripts/test-care.js
import { randomBytes } from 'node:crypto';

const AUTH = `${process.env.AUTH_SERVICE_URL || 'http://localhost:3001'}/api/auth`;
const API = `${process.env.CARE_SERVICE_URL || 'http://care-service:3003'}/api/appointments`;
const run = randomBytes(4).toString('hex');
let failed = 0;

async function call(url, { method = 'GET', body, form, token } = {}) {
  const res = await fetch(url, { method, headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) }, body: form || (body && JSON.stringify(body)) });
  return { status: res.status, data: await res.json().catch(() => null) };
}
const check = (label, ok, info = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'OK    ' : 'ECHEC '} ${label}${ok ? '' : ` ${info}`}`);
};
const expect = async (label, promise, status) => {
  const r = await promise;
  check(label, r.status === status, `(reçu ${r.status} : ${r.data?.message})`);
  return r.data;
};

// Comptes de test (le médecin est validé avec le compte administrateur)
const admin = (await call(`${AUTH}/login`, { method: 'POST', body: { email: process.env.ADMIN_EMAIL || 'admin@medicare.com', password: process.env.ADMIN_PASSWORD || 'admin123' } })).data;
const form = new FormData();
Object.entries({ role: 'doctor', name: `Dr. Test ${run}`, email: `d-${run}@example.com`, password: 'secret123', phone: '71123456', specialty: 'ORL', licenseNumber: '1', city: 'Ben Arous', price: '60' }).forEach(([k, v]) => form.append(k, v));
form.append('diploma', new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), 'd.pdf');
const doc = (await call(`${AUTH}/register`, { method: 'POST', form })).data;
const patient = async (n) => (await call(`${AUTH}/register`, { method: 'POST', body: { role: 'patient', name: `Patient ${n}`, email: `p${n}-${run}@example.com`, password: 'secret123', phone: '20123456', birthDate: '2000-01-01', gender: 'Femme' } })).data;
const [p1, p2] = [await patient(1), await patient(2)];

const start = Date.now() + 48 * 3600e3;
const range = { start: new Date(start).toISOString(), end: new Date(start + 90 * 60e3).toISOString(), duration: 30 };
await expect('Médecin non validé : créneaux refusés', call(`${API}/slots`, { method: 'POST', token: doc.token, body: range }), 403);
// validation par le user-service
const USERS = `${process.env.USER_SERVICE_URL || 'http://user-service:3002'}/api/users`;
await call(`${USERS}/${doc.user.id}`, { method: 'PATCH', token: admin.token, body: { status: 'approved' } });
await expect('Médecin : ajoute ses horaires', call(`${API}/slots`, { method: 'POST', token: doc.token, body: range }), 201);
await expect('Créneaux en double refusés', call(`${API}/slots`, { method: 'POST', token: doc.token, body: range }), 409);

const found = await expect('Recherche nom + spécialité + ville', call(`${API}/doctors?name=${run}&specialty=ORL&city=ben%20arous`, { token: p1.token }), 200);
check('Le médecin est trouvé avec 3 créneaux libres', found.length === 1 && found[0].free === 3);
const none = await expect('Recherche dans une autre ville', call(`${API}/doctors?name=${run}&city=Sfax`, { token: p1.token }), 200);
check('Aucun résultat', none.length === 0);

const slots = (await call(`${API}/doctors/${doc.user.id}/slots`, { token: p1.token })).data;
const book = (who, slot) => call(API, { method: 'POST', token: who.token, body: { slotId: slot.id, reason: 'Contrôle' } });
const race = await Promise.all([book(p1, slots[0]), book(p2, slots[0])]);
check('Double réservation bloquée', race.map((r) => r.status).sort().join() === '201,409', race.map((r) => r.status).join());
const winner = race[0].status === 201 ? p1 : p2;
const loser = winner === p1 ? p2 : p1;
const id = race.find((r) => r.status === 201).data.id;

await expect('Patient : ne peut pas confirmer', call(`${API}/${id}`, { method: 'PATCH', token: winner.token, body: { action: 'confirm' } }), 403);
await expect('Autre patient : ne peut pas annuler', call(`${API}/${id}`, { method: 'PATCH', token: loser.token, body: { action: 'cancel' } }), 409);
await expect('Créneau réservé non supprimable', call(`${API}/slots/${slots[0].id}`, { method: 'DELETE', token: doc.token }), 409);
await expect('Médecin : confirme', call(`${API}/${id}`, { method: 'PATCH', token: doc.token, body: { action: 'confirm' } }), 200);
await expect('Patient : annule', call(`${API}/${id}`, { method: 'PATCH', token: winner.token, body: { action: 'cancel' } }), 200);
const again = await expect('Créneau libéré : nouvelle réservation', book(loser, slots[0]), 201);
await expect('Médecin : refuse', call(`${API}/${again.id}`, { method: 'PATCH', token: doc.token, body: { action: 'refuse' } }), 200);
const history = (await call(API, { token: winner.token })).data;
check('Historique complet', history[0]?.history.map((h) => h.status).join() === 'pending,confirmed,cancelled');
await expect('Médecin : supprime un créneau libre', call(`${API}/slots/${slots[1].id}`, { method: 'DELETE', token: doc.token }), 204);
const base = Date.now() + 320 * 3600e3;
await expect('Médecin : ajoute deux créneaux', call(`${API}/slots`, { method: 'POST', token: doc.token, body: { start: new Date(base).toISOString(), end: new Date(base + 3600e3).toISOString(), duration: 30 } }), 201);
const free = (await call(`${API}/doctors/${doc.user.id}/slots`, { token: p1.token })).data.filter((s) => new Date(s.start).getTime() >= base);
const booked = (await call(API, { method: 'POST', token: p1.token, body: { slotId: free[0].id, reason: 'Avant' } })).data;
await expect('Patient : modifie son rendez-vous', call(`${API}/${booked.id}`, { method: 'PUT', token: p1.token, body: { slotId: free[1].id, reason: 'Après' } }), 200);
await expect('Médecin : ne peut pas utiliser la route patient', call(`${API}/${booked.id}`, { method: 'PUT', token: doc.token, body: { reason: 'x' } }), 403);
const when = new Date(Date.now() + 240 * 3600e3).toISOString();
await expect('Médecin : crée un rendez-vous', call(`${API}/doctor`, { method: 'POST', token: doc.token, body: { patientId: p1.user.id, start: when, reason: 'Contrôle' } }), 201);
const made = (await call(API, { token: doc.token })).data.find((a) => a.reason === 'Contrôle');
await expect('Médecin : modifie ce rendez-vous', call(`${API}/doctor/${made?.id}`, { method: 'PUT', token: doc.token, body: { start: when, status: 'cancelled', reason: 'Contrôle' } }), 200);
await expect('Patient : ne peut pas le supprimer', call(`${API}/doctor/${made?.id}`, { method: 'DELETE', token: p1.token }), 403);
await expect('Médecin : supprime ce rendez-vous', call(`${API}/doctor/${made?.id}`, { method: 'DELETE', token: doc.token }), 204);
await expect('Accès sans jeton refusé', call(API), 401);

for (const u of [doc, p1, p2]) await call(`${USERS}/${u.user.id}`, { method: 'DELETE', token: admin.token });
console.log(failed ? `\n${failed} test(s) en échec.` : '\nTous les tests passent.');
process.exit(failed ? 1 : 0);
