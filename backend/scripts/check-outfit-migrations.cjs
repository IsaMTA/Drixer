// Guard against applying unrelated pending migrations or an unresolved failure.
require('dotenv').config({quiet: true});
const { Client } = require('pg');
const { readdirSync } = require('node:fs');
async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const {rows} = await client.query('SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations"');
    if (rows.some(row => !row.finished_at && !row.rolled_back_at)) throw new Error('There is an unresolved failed migration.');
    const completed = new Set(rows.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name));
    const pending = readdirSync('prisma/migrations', {withFileTypes: true}).filter(entry => entry.isDirectory() && !completed.has(entry.name)).map(entry => entry.name);
    if (pending.some(name => name !== '20261026170000_add_outfits')) throw new Error('Unrelated pending migrations: ' + pending.join(', '));
    console.log('OK: migration guard; only the additive outfits migration can be applied.');
  } finally { await client.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
