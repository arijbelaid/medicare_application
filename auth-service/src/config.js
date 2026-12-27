import 'dotenv/config';

const env = process.env;
const isProd = env.NODE_ENV === 'production';

if (isProd && !env.JWT_SECRET) throw new Error('JWT_SECRET est obligatoire en production.');

export const config = {
  port: Number(env.PORT) || 3001,
  isProd,
  databaseUrl: env.DATABASE_URL || 'postgres://medicare:medicare_pwd@localhost:5432/medicare_auth',
  jwtSecret: env.JWT_SECRET || 'dev-only-secret-do-not-use-in-production',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '1d',
  bcryptRounds: Number(env.BCRYPT_ROUNDS) || 12,
  corsOrigin: (env.CORS_ORIGIN || 'http://localhost:3000').split(',').map((s) => s.trim()),
  adminCode: env.ADMIN_CODE,
  internalKey: env.INTERNAL_KEY,
  appUrl: env.APP_URL || 'http://localhost:3000',
  smtpUrl: env.SMTP_URL || 'smtp://localhost:1025',
  mailFrom: env.MAIL_FROM || 'MediCare <no-reply@medicare.tn>',
  admin: { name: env.ADMIN_NAME || 'Administrateur', email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }
};
