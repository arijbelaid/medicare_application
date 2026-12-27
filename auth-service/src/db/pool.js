import pg from 'pg';
import { config } from '../config.js';

// DATE -> chaîne "YYYY-MM-DD" (évite les décalages de fuseau), NUMERIC -> nombre
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(1700, (v) => parseFloat(v));

export const pool = new pg.Pool({ connectionString: config.databaseUrl });
export const query = (text, params) => pool.query(text, params);
