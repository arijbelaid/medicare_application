// Mot de passe oublié : lien envoyé automatiquement à l'adresse du compte
import bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { query } from '../db/pool.js';
import { redis, saveResetToken } from '../redis.js';
import { mailer, mailFrom } from '../mailer.js';

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

export async function sendPasswordLink({ id, email }) {
  const token = randomBytes(32).toString('hex');
  await saveResetToken(id, sha256(token));
  // sans await : le temps de réponse ne révèle pas si le compte existe
  mailer.sendMail({
    from: mailFrom, to: email, subject: 'Choisissez votre mot de passe MediCare',
    text: `Cliquez sur ce lien pour choisir votre mot de passe (valable 30 minutes) :\n${config.appUrl}/reset-password?token=${token}\n\nAprès expiration, utilisez « Mot de passe oublié ».`
  }).catch((e) => console.error('[mail]', e.message));
}

export async function forgotPassword(req, res, next) {
  try {
    const { rows } = await query('SELECT id, email FROM users WHERE email = $1 AND active', [req.body.email]);
    if (rows[0]) {
      await sendPasswordLink(rows[0]);
    }
    res.json({ message: 'Si un compte existe avec cette adresse, un lien a été envoyé.' });
  } catch (e) { next(e); }
}

export async function resetPassword(req, res, next) {
  try {
    const hash = await bcrypt.hash(req.body.password, config.bcryptRounds);
    // suppression et lecture en une requête : le lien ne sert qu'une fois
    const userId = await redis.getDel(`reset:${sha256(req.body.token)}`); // usage unique
    if (!userId) return res.status(400).json({ message: 'Lien invalide ou expiré. Faites une nouvelle demande.' });
    await query('UPDATE users SET password_hash = $1, password_changed_at = now(), updated_at = now() WHERE id = $2', [hash, userId]);
    res.json({ message: 'Mot de passe modifié. Vous pouvez vous connecter.' });
  } catch (e) { next(e); }
}
