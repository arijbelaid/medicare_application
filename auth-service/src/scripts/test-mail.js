// docker compose exec auth-service node src/scripts/test-mail.js adresse@exemple.com
import { mailer, mailFrom, realMail } from '../mailer.js';

const to = process.argv[2];
if (!to) { console.log('Indiquez l’adresse du destinataire.'); process.exit(1); }
console.log(realMail ? 'Mode : Gmail (envoi réel)' : 'Mode : boîte de test. GMAIL_USER / GMAIL_APP_PASSWORD absents.');
try {
  await mailer.sendMail({ from: mailFrom, to, subject: 'Test MediCare', text: 'La configuration e-mail fonctionne.' });
  console.log('E-mail accepté par le serveur.');
} catch (e) { console.log('ECHEC :', e.message); process.exit(1); }
