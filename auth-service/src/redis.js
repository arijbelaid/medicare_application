// Redis (clé-valeur) : jetons déconnectés et liens de réinitialisation, avec expiration automatique
import { createClient } from 'redis';

export const redis = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
redis.on('error', (e) => console.error('[redis]', e.message));
await redis.connect();

export async function saveResetToken(userId, hash, ttl = 1800) {
  const old = await redis.getSet(`resetuser:${userId}`, hash); // un seul lien valable par compte
  if (old) await redis.del(`reset:${old}`);
  await redis.expire(`resetuser:${userId}`, ttl);
  await redis.set(`reset:${hash}`, String(userId), { EX: ttl });
}
