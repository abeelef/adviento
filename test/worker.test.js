import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/index.js';

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
  const env = {
    ADVENT_PASSWORD: 'test-secret', DEV_SIMULATION: 'local', DEV_NOW: '2026-12-01T00:00:00+01:00',
    DB: {
      prepare(sql) {
        return { bind(...args) {
          const statement = db.prepare(sql);
          return {
            first: async () => statement.get(...args),
            all: async () => ({ results: statement.all(...args) }),
            run: async () => statement.run(...args),
          };
        } };
      },
      async batch(statements) { return Promise.all(statements.map((s) => s.all())); },
    },
  };
  const secret = 'contenido futuro';
  const insert = db.prepare('INSERT INTO content VALUES (?, ?)');
  insert.run(1, JSON.stringify({ title: 'Visible', intro:'Regalo', clues:[{id:1,text:'pista'}], reward: {title:'Cupón'} }));
  insert.run(2, JSON.stringify({ title: secret, intro:secret }));
  insert.run(3, JSON.stringify({ title: 'Regalo del día 3', intro: 'Ya puedes abrirlo.' }));
  const origin = 'http://localhost';
  const client = () => {
    let cookie;
    return async (path, body, spoofOrigin, host = origin) => {
      const headers = {};
      if (cookie) headers.Cookie = cookie;
      const response = await worker.fetch(new Request(host + '/api' + path, body === undefined ? { headers } : {
        method: 'POST', headers: { ...headers, Origin: spoofOrigin ?? host, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }), env);
      const set = response.headers.get('Set-Cookie');
      if (set) cookie = set.split(';')[0];
      return response;
    };
  };
  return { client, env, secret };
}

test('autenticación, origen, bloqueo por fecha y contenido privado', async () => {
  const { client, secret } = setup();
  const api = client();
  assert.equal((await api('/calendar')).status, 401);
  assert.equal((await api('/auth/login', {password:'test-secret'}, 'https://otro.example')).status, 403);
  assert.equal((await api('/auth/login', {password:'wrong'})).status, 401);
  const login = await api('/auth/login', {password:'test-secret'});
  assert.equal(login.status, 200);
  assert.match(login.headers.get('Set-Cookie'), /HttpOnly; SameSite=Strict/);
  assert.equal((await api('/auth/session')).status, 200);
  const calendar = await api('/calendar?date=2026-12-24');
  assert.match(calendar.headers.get('Cache-Control'), /no-store/);
  assert.ok(!(await calendar.text()).includes(secret));
  for (const [path, body] of [['/calendar/2'], ['/calendar/2/open', {}], ['/calendar/2/complete', {}]]) {
    const response = await api(path, body);
    assert.equal(response.status, 423);
    assert.ok(!(await response.text()).includes(secret));
  }
  assert.equal((await api('/auth/logout', {})).status, 200);
  assert.equal((await api('/calendar')).status, 401);
});

test('progreso entre sesiones, recompensas idempotentes, y teorías por fecha', async () => {
  const { client, env } = setup();
  const api = client();
  await api('/auth/login', {password:'test-secret'});
  assert.equal((await api('/rewards/1/redeem', {})).status, 404);
  assert.equal((await api('/calendar/1/complete', {})).status, 409);
  const open = await (await api('/calendar/1/open', {})).json();
  assert.equal(open.title, 'Visible');
  assert.equal(open.reward, undefined);
  assert.equal(open.clues, undefined);
  assert.equal((await api('/mysteries/1/theory', { text:'una teoría' })).status, 423);
  await api('/calendar/1/complete', {});
  await api('/calendar/1/complete', {});
  const second = client();
  await second('/auth/login', {password:'test-secret'});
  assert.equal((await (await second('/rewards')).json()).length, 1);
  assert.equal((await (await second('/mysteries')).json()).clues.length, 1);
  assert.equal((await second('/rewards/1/redeem', {})).status, 200);
  assert.equal((await second('/rewards/1/redeem', {})).status, 200);
  assert.ok((await (await api('/rewards')).json())[0].redeemed);
  env.DEV_NOW = '2026-12-23T00:00:00+01:00';
  assert.equal((await second('/mysteries/1/theory', { text:'mi teoría' })).status, 200);
  assert.equal((await (await api('/mysteries')).json()).theories[0].text, 'mi teoría');
});

test('acota los intentos y emite una cookie Secure en HTTPS', async () => {
  const { client } = setup();
  const api = client();
  const secure = await api('/auth/login', {password:'test-secret'}, undefined, 'https://worker.example');
  assert.match(secure.headers.get('Set-Cookie'), /; Secure$/);
  for (let i = 0; i < 7; i++) assert.equal((await api('/auth/login', {password:'wrong'})).status, 401);
  assert.equal((await api('/auth/login', {password:'test-secret'})).status, 429);
});

test('abre y guarda el regalo 3 desde el día 2 a las 22:00, pero no antes', async () => {
  const { client, env } = setup();
  const api = client();
  await api('/auth/login', { password: 'test-secret' });
  env.DEV_NOW = '2026-12-02T21:59:59.999+01:00';
  const before = await (await api('/calendar')).json();
  assert.equal(before.days[2].status, 'locked');
  assert.equal(before.next, Date.parse('2026-12-02T22:00:00+01:00'));
  for (const [path, body] of [['/calendar/3'], ['/calendar/3/open', {}], ['/calendar/3/complete', {}]]) {
    assert.equal((await api(path, body)).status, 423);
  }
  env.DEV_NOW = '2026-12-02T22:00:00+01:00';
  const after = await (await api('/calendar')).json();
  assert.equal(after.current, 2);
  assert.equal(after.days[2].status, 'available');
  assert.equal(after.days[2].at, before.next);
  assert.equal(after.days[3].status, 'locked');
  assert.equal((await api('/calendar/3/open', {})).status, 200);
  assert.equal((await (await api('/calendar/3/complete', {})).json()).completed, true);
  env.DEV_NOW = '2026-12-03T00:00:00+01:00';
  const midnight = await (await api('/calendar')).json();
  assert.equal(midnight.days[2].status, 'complete');
  assert.equal(midnight.available, 3);
  assert.equal(midnight.current, 3);
});
