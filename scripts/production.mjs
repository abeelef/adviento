import { readFile, writeFile } from 'node:fs/promises';
const [databaseId] = process.argv.slice(2);
if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(databaseId ?? '') || /^0{8}-/.test(databaseId)) {
  throw new Error('Pasa el database_id devuelto por Wrangler.');
}
const settings = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
settings.d1_databases[0].database_id = databaseId;
delete settings.vars;
await writeFile('wrangler.production.jsonc', JSON.stringify(settings, null, 2) + '\n');
