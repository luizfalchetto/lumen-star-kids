// Cria/atualiza as tabelas. Roda no build do Vercel (npm run build) e pode ser rodado à mão: npm run migrate
import pg from 'pg';

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.warn('migrate: DATABASE_URL ainda não configurada — pulando (as tabelas serão criadas no primeiro acesso).');
  process.exit(0);
}
const local = /localhost|127\.0\.0\.1/.test(url);
const client = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } });

import { SCHEMA_SQL as SQL } from '../lib/schema.js';


await client.connect();
await client.query(SQL);
await client.end();
console.log('migrate: ok');
