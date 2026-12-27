import { redis } from '../redis.js';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { query } from '../db/pool.js';

// Vérifie le JWT (signature, expiration, liste noire de déconnexion)
export async function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ message: 'Authentification requise.' });

  let payload;
  try { payload = jwt.verify(token, config.jwtSecret); }
  catch { return res.status(401).json({ message: 'Session expirée ou invalide. Reconnectez-vous.' }); }

  try {
    const revoked = await redis.exists(`revoked:${payload.jti}`);
    if (revoked) return res.status(401).json({ message: 'Session terminée. Reconnectez-vous.' });
    const { rows } = await query('SELECT active, EXTRACT(EPOCH FROM password_changed_at) AS changed FROM users WHERE id = $1', [payload.sub]);
    if (!rows[0]?.active) return res.status(401).json({ message: 'Compte désactivé ou supprimé.' });
    if (payload.iat < Math.floor(rows[0].changed || 0)) return res.status(401).json({ message: 'Mot de passe modifié. Reconnectez-vous.' });
  } catch (e) { return next(e); }

  req.auth = payload; // { sub, role, email, name, jti, exp }
  next();
}

// Restreint une route à certains rôles : authorize('admin')
export const authorize = (...roles) => (req, res, next) =>
  roles.includes(req.auth?.role) ? next() : res.status(403).json({ message: 'Accès refusé pour votre rôle.' });
