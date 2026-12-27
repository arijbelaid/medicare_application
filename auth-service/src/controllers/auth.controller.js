import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import { redis } from '../redis.js';
import { pool, query } from '../db/pool.js';
import { sendPasswordLink } from './account.controller.js';
import { toUser } from '../models.js';
import { messages, patientSchemas, profileSchemas } from '../middleware/validate.js';

export const signToken = (u) =>
  jwt.sign({ role: u.role, email: u.email, name: u.name }, config.jwtSecret, {
    subject: String(u.id), jwtid: randomUUID(), expiresIn: config.jwtExpiresIn
  });

// Hash factice : on compare toujours, même si l'e-mail n'existe pas (anti-énumération par temps de réponse)
const DUMMY_HASH = bcrypt.hashSync('dummy-password', config.bcryptRounds);

export async function register(req, res, next) {
  let client;
  try {
    const b = req.body;
    const hash = await bcrypt.hash(b.password, config.bcryptRounds);
    client = await pool.connect();
    await client.query('BEGIN'); // compte et diplôme : tout ou rien
    const { rows } = await client.query(
      `INSERT INTO users (name, email, password_hash, role, phone, birth_date, gender, diseases, specialty, license_number, city, price, bio)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [b.name, b.email, hash, b.role, b.phone,
       b.birthDate ?? null, b.gender ?? null, b.diseases ?? null,
       b.specialty ?? null, b.licenseNumber ?? null, b.city ?? null, b.price ?? null, b.bio ?? null]
    );
    if (b.role === 'doctor') {
      rows[0].status = 'pending'; // à valider par l'administrateur
      await client.query("UPDATE users SET status = 'pending' WHERE id = $1", [rows[0].id]);
      await client.query('INSERT INTO diplomas (user_id, mime_type, content) VALUES ($1,$2,$3)', [rows[0].id, req.file.detected, req.file.buffer]);
    }
    await client.query('COMMIT');
    res.status(201).json({ token: signToken(rows[0]), user: toUser(rows[0]) });
  } catch (e) {
    await client?.query('ROLLBACK').catch(() => {});
    next(e);
  } finally { client?.release(); }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
    const ok = await bcrypt.compare(password, rows[0]?.password_hash ?? DUMMY_HASH);
    if (!rows[0] || !ok) return res.status(401).json({ message: 'E-mail ou mot de passe incorrect.' });
    if (!rows[0].active) return res.status(403).json({ message: 'Ce compte est désactivé. Contactez l’administrateur.' });
    res.json({ token: signToken(rows[0]), user: toUser(rows[0]) });
  } catch (e) { next(e); }
}

// Le JWT est sans état : la déconnexion l'ajoute à la liste noire jusqu'à son expiration
export async function logout(req, res, next) {
  try {
    await redis.set(`revoked:${req.auth.jti}`, '1', { EXAT: req.auth.exp });
    res.json({ message: 'Déconnexion réussie.' });
  } catch (e) { next(e); }
}

export async function me(req, res, next) {
  try {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.auth.sub]);
    if (!rows[0]) return res.status(401).json({ message: 'Compte introuvable.' });
    res.json(toUser(rows[0]));
  } catch (e) { next(e); }
}

// Utilisé par les autres microservices pour valider un jeton
export const verify = (req, res) =>
  res.json({ valid: true, user: { id: Number(req.auth.sub), role: req.auth.role, email: req.auth.email, name: req.auth.name } });

// Annuaire des médecins (recherche par nom ou spécialité) : utilisé par les patients
export async function listDoctors(req, res, next) {
  try {
    const q = String(req.query.q || '').trim();
    const specialty = String(req.query.specialty || '').trim();
    const { rows } = await query(
      `SELECT * FROM users WHERE role = 'doctor' AND active AND status = 'approved'
         AND ($1 = '' OR name ILIKE '%' || $1 || '%' OR specialty ILIKE '%' || $1 || '%')
         AND ($2 = '' OR specialty = $2)
       ORDER BY created_at DESC`,
      [q, specialty]
    );
    res.json(rows.map((r) => ({ id: r.id, name: r.name, specialty: r.specialty, city: r.city, phone: r.phone, email: r.email, price: r.price, bio: r.bio })));
  } catch (e) { next(e); }
}

export async function listUsers(req, res, next) {
  try {
    const { rows } = await query(
      `SELECT u.*, d.user_id IS NOT NULL AS has_diploma FROM users u
       LEFT JOIN diplomas d ON d.user_id = u.id ORDER BY u.created_at DESC`
    );
    res.json(rows.map((r) => ({ ...toUser(r), hasDiploma: r.has_diploma, active: r.active })));
  } catch (e) { next(e); }
}

export async function getDiploma(req, res, next) {
  try {
    if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ message: 'Diplôme introuvable.' });
    const { rows } = await query('SELECT mime_type, content FROM diplomas WHERE user_id = $1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Diplôme introuvable.' });
    res.set({ 'Content-Type': rows[0].mime_type, 'Content-Disposition': 'attachment', 'Cache-Control': 'no-store' });
    res.send(rows[0].content);
  } catch (e) { next(e); }
}

export async function deleteUser(req, res, next) {
  try {
    if (!/^\d{1,9}$/.test(req.params.id)) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    const r = await query('DELETE FROM users WHERE id = $1', [req.params.id]);
    if (!r.rowCount) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    res.status(204).end();
  } catch (e) { next(e); }
}

// Activation / désactivation et validation / refus d'un médecin
export async function updateUser(req, res, next) {
  try {
    const { active, status } = req.body;
    const valid = /^\d{1,9}$/.test(req.params.id)
      && (active === undefined || typeof active === 'boolean')
      && (status === undefined || ['approved', 'rejected'].includes(status))
      && (active !== undefined || status !== undefined);
    if (!valid) return res.status(400).json({ message: 'Requête invalide.' });
    const r = await query(
      `UPDATE users SET active = COALESCE($1, active), status = COALESCE($2, status), updated_at = now()
       WHERE id = $3 AND ($2::text IS NULL OR role = 'doctor')`,
      [active ?? null, status ?? null, req.params.id]
    );
    if (!r.rowCount) return res.status(404).json({ message: 'Compte introuvable.' });
    res.status(204).end();
  } catch (e) { next(e); }
}

// Gestion des patients par un médecin validé (coordonnées et maladies)
const toPatient = (r) => ({ id: r.id, name: r.name, email: r.email, phone: r.phone, gender: r.gender, birthDate: r.birth_date, diseases: r.diseases });

export async function requireApprovedDoctor(req, res, next) {
  try {
    const doc = await query("SELECT 1 FROM users WHERE id = $1 AND role = 'doctor' AND active AND status = 'approved'", [Number(req.query.doctor) || 0]);
    if (!doc.rowCount) return res.status(403).json({ message: 'Votre compte médecin doit d’abord être validé par l’administrateur.' });
    next();
  } catch (e) { next(e); }
}

export async function listPatients(req, res, next) {
  try {
    const { rows } = await query("SELECT * FROM users WHERE role = 'patient' AND active ORDER BY name");
    res.json(rows.map(toPatient));
  } catch (e) { next(e); }
}

const check = (schema, body, res, options) => {
  const { value, error } = schema.validate(body, { ...options, stripUnknown: true, messages, errors: { wrap: { label: false } } });
  if (error) res.status(400).json({ message: error.details[0].message });
  return error ? null : value;
};

export async function createPatient(req, res, next) {
  try {
    const b = check(patientSchemas.create, req.body, res);
    if (!b) return;
    // mot de passe aléatoire : le patient choisit le sien avec le lien reçu par e-mail
    const hash = await bcrypt.hash(randomUUID(), config.bcryptRounds);
    const { rows } = await query(
      `INSERT INTO users (name, email, password_hash, role, phone, birth_date, gender, diseases)
       VALUES ($1,$2,$3,'patient',$4,$5,$6,$7) RETURNING *`,
      [b.name, b.email, hash, b.phone, b.birthDate, b.gender, b.diseases]
    );
    await sendPasswordLink(rows[0]);
    res.status(201).json(toPatient(rows[0]));
  } catch (e) { next(e); }
}

export async function updatePatient(req, res, next) {
  try {
    const b = check(patientSchemas.update, req.body, res, { noDefaults: true }); // champ absent = maladies conservées
    if (!b) return;
    const { rows } = await query(
      `UPDATE users SET name = $1, phone = $2, birth_date = $3, gender = $4, diseases = COALESCE($5, diseases), updated_at = now()
       WHERE id = $6 AND role = 'patient' RETURNING *`,
      [b.name, b.phone, b.birthDate, b.gender, b.diseases ?? null, Number(req.params.id) || 0]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Patient introuvable.' });
    res.json(toPatient(rows[0]));
  } catch (e) { next(e); }
}

export async function deletePatient(req, res, next) {
  try {
    const r = await query("DELETE FROM users WHERE id = $1 AND role = 'patient'", [Number(req.params.id) || 0]);
    if (!r.rowCount) return res.status(404).json({ message: 'Patient introuvable.' });
    res.status(204).end();
  } catch (e) { next(e); }
}

// Modification de son propre profil (ni rôle, ni e-mail, ni statut)
export async function updateProfile(req, res, next) {
  try {
    const found = await query('SELECT * FROM users WHERE id = $1', [Number(req.params.id) || 0]);
    const user = found.rows[0];
    if (!user) return res.status(404).json({ message: 'Compte introuvable.' });
    const { value, error } = profileSchemas[user.role].validate(req.body, { stripUnknown: true, noDefaults: true, messages, errors: { wrap: { label: false } } });
    if (error) return res.status(400).json({ message: error.details[0].message });
    const columns = { name: 'name', phone: 'phone', birthDate: 'birth_date', gender: 'gender', diseases: 'diseases', specialty: 'specialty', city: 'city', price: 'price', bio: 'bio' };
    const keys = Object.keys(value); // uniquement les champs autorisés par le schéma
    const set = keys.map((k, i) => `${columns[k]} = $${i + 1}`).join(', ');
    const { rows } = await query(`UPDATE users SET ${set}, updated_at = now() WHERE id = $${keys.length + 1} RETURNING *`, [...keys.map((k) => value[k]), user.id]);
    res.json(toUser(rows[0]));
  } catch (e) { next(e); }
}

// Crée l'administrateur au premier démarrage (ADMIN_EMAIL / ADMIN_PASSWORD)
export async function seedAdmin() {
  const { name, email, password } = config.admin;
  if (!email || !password) return;
  const hash = await bcrypt.hash(password, config.bcryptRounds);
  const r = await query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, lower($2), $3, 'admin') ON CONFLICT (email) DO NOTHING`,
    [name, email, hash]
  );
  if (r.rowCount) console.log(`[seed] administrateur créé : ${email}`);
}
