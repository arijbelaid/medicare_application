import nodemailer from 'nodemailer';
import { config } from './config.js';

const user = process.env.GMAIL_USER?.trim();
const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '');
export const realMail = Boolean(user && pass);

// Gmail si configuré, sinon la boîte de test (Mailpit)
export const mailer = nodemailer.createTransport(realMail ? { service: 'gmail', auth: { user, pass } } : config.smtpUrl);
export const mailFrom = process.env.MAIL_FROM || (realMail ? `MediCare <${user}>` : 'MediCare <no-reply@medicare.tn>');
