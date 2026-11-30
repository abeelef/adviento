import { readFile, writeFile } from 'node:fs/promises';

const [input, output] = process.argv.slice(2);
if (!input || !output?.endsWith('.local.sql')) {
  throw new Error('Uso: npm run content:sql -- <contenido.json> <nombre.local.sql>');
}
const entries = JSON.parse(await readFile(input, 'utf8'));
if (!Array.isArray(entries) || entries.length !== 24
  || entries.some((entry, i) => entry.day !== i + 1 || typeof entry.title !== 'string' || typeof entry.intro !== 'string')) {
  throw new Error('Se requieren exactamente 24 entradas ordenadas, con title e intro.');
}
const sql = entries.map(({ day, ...payload }) => {
  const serialized = JSON.stringify(payload).replaceAll("'", "''");
  return "INSERT INTO content (day,payload) VALUES (" + day + ",'" + serialized + "') ON CONFLICT(day) DO UPDATE SET payload=excluded.payload;";
});
await writeFile(output, sql.join('\n') + '\n', { mode: 0o600 });
console.log('Archivo SQL privado listo.');
