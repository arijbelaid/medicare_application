import fs from 'node:fs';
import { pool } from './pool.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function migrate(retries = 15) {
  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query(fs.readFileSync(new URL('./init.sql', import.meta.url), 'utf8'));
      console.log('[db] schéma prêt');
      return;
    } catch (e) {
      console.log(`[db] PostgreSQL indisponible (${i}/${retries}) : ${e.message}`);
      if (i === retries) throw e;
      await sleep(2000);
    }
  }
}
