import { calendarAt, unlockTime } from './calendar.js';

const cookie = 'desi_session';
const sessionAge = 45 * 86400;
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};
const json = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { ...headers, ...extra } });
const error = (status, message) => json({ error: message }, status);
const digest = async (value) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))];
const hash = async (value) => (await digest(value)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
const validList = (answer, length, test) => Array.isArray(answer) && answer.length === length && answer.every(test);

function validResult(game, answer, elapsed) {
  if (!game) return answer == null;
  if (game.skip && answer === 'skip') return elapsed >= game.skip * 1000;
  if (game.minimum && elapsed < game.minimum * 1000) return false;
  switch (game.type) {
    case 'count': return validList(answer, game.count, (n, i) => n === i);
    case 'sequence': return validList(answer, game.order.length, (n, i) => n === game.order[i]);
    case 'collection': return validList(answer, game.items.length, (n) => Number.isInteger(n) && n >= 0 && n < game.items.length)
      && new Set(answer).size === game.items.length;
    case 'choices': return validList(answer, game.questions.length, (n, i) => Number.isInteger(n) && n >= 0 && n < game.questions[i].options.length);
    case 'choice': return Number.isInteger(answer) && answer >= 0 && answer < game.options.length;
    case 'word': return typeof answer === 'string'
      && answer.trim().toLocaleLowerCase('es').replace(/^(?:el|la|un|una)\s+/, '').replace(/[.!?]+$/, '') === game.solution;
    case 'nails': return validList(answer, 5, (n) => validList(n, 2, (value, i) => Number.isInteger(value) && value >= 0 && value <= (i ? 4 : 5)));
    case 'maze': {
      if (!Array.isArray(answer) || answer.length > 200 || answer[0] !== 0 || answer.at(-1) !== game.grid.join('').length - 1) return false;
      const width = game.grid[0].length;
      const grid = game.grid.join('');
      return answer.every((n, i) => Number.isInteger(n) && grid[n] === '.' && (!i
        || Math.abs(n - answer[i-1]) === width
        || (Math.abs(n - answer[i-1]) === 1 && Math.floor(n / width) === Math.floor(answer[i-1] / width))));
    }
    default: return false;
  }
}

function validBody(request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) return false;
  return /^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '');
}

async function bodyOf(request) {
  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let raw = '';
  if (!reader) throw new Error('body');
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > 8192) {
      await reader.cancel();
      throw new Error('size');
    }
    raw += decoder.decode(value, { stream: true });
  }
  const data = JSON.parse(raw + decoder.decode());
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('object');
  return data;
}

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && url.protocol === 'http:';
  const secure = local ? '' : '; Secure';
  if (!path.startsWith('/api/')) {
    const asset = await env.ASSETS.fetch(request);
    const result = new Response(asset.body, asset);
    result.headers.set('X-Robots-Tag', headers['X-Robots-Tag']);
    result.headers.set('Content-Security-Policy', "default-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    result.headers.set('X-Content-Type-Options', 'nosniff');
    return result;
  }
  const run = (sql, ...args) => env.DB.prepare(sql).bind(...args);
  const realNow = Date.now();
  const simulated = local && env.DEV_SIMULATION === 'local' ? Date.parse(env.DEV_NOW) : NaN;
  const now = Number.isFinite(simulated) ? simulated : realNow;
  const calendar = calendarAt(now);
  const post = request.method === 'POST';
  if (!post && request.method !== 'GET') return error(405, 'Método no permitido.');
  if (post && !validBody(request)) return error(403, 'Petición no autorizada.');
  let body = {};
  if (post) {
    try { body = await bodyOf(request); } catch { return error(400, 'Petición no válida.'); }
  }
  if (post && path === '/api/auth/login') {
    if (!env.ADVENT_PASSWORD) return error(503, 'El acceso está pendiente de configurar.');
    if (typeof body.password !== 'string' || body.password.length > 128) return error(400, 'Contraseña no válida.');
    const ip = await hash(request.headers.get('CF-Connecting-IP') || 'local');
    const bucket = Math.floor(realNow / 900_000);
    const hit = (scope) => run(
      'INSERT INTO login_attempts VALUES (?, ?, 1) ON CONFLICT(scope) DO UPDATE SET attempts = CASE WHEN bucket = excluded.bucket THEN attempts + 1 ELSE 1 END, bucket = excluded.bucket RETURNING attempts',
      scope, bucket);
    const globalLimit = await hit('global').first();
    if (globalLimit.attempts > 40 || (await hit(ip).first()).attempts > 8) return error(429, 'Floppy ha cerrado la puerta un ratito. Inténtalo más tarde.');
    const [actual, expected] = await Promise.all([digest(body.password), digest(env.ADVENT_PASSWORD)]);
    if (actual.reduce((difference, byte, i) => difference | (byte ^ expected[i]), 0)) return error(401, 'Contraseña incorrecta.');
    const token = crypto.randomUUID() + crypto.randomUUID();
    await env.DB.batch([
      run('DELETE FROM sessions WHERE expires <= ?', realNow),
      run('DELETE FROM login_attempts WHERE bucket < ?', bucket - 1),
      run('INSERT INTO sessions VALUES (?, ?)', await hash(token), realNow + sessionAge * 1000),
    ]);
    return json({ ok: true }, 200, { 'Set-Cookie': `${cookie}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${sessionAge}${secure}` });
  }
  const token = request.headers.get('Cookie')?.match(/(?:^|; )desi_session=([\da-f-]{72})(?:;|$)/i)?.[1];
  const key = token ? await hash(token) : null;
  const session = key && await run('SELECT 1 FROM sessions WHERE token = ? AND expires > ?', key, realNow).first();
  if (!session) return error(401, 'Necesitas iniciar sesión.');
  if (!post && path === '/api/auth/session') return json({ ok: true });
  if (post && path === '/api/auth/logout') {
    await run('DELETE FROM sessions WHERE token = ?', key).run();
    return json({ ok: true }, 200, { 'Set-Cookie': `${cookie}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}` });
  }
  if (!post && path === '/api/calendar') {
    const { results } = await run('SELECT day, opened, completed FROM progress WHERE day <= ?', calendar.available).all();
    return json({ ...calendar, days: Array.from({ length: 24 }, (_, i) => {
      const day = i + 1;
      const state = results.find((entry) => entry.day === day);
      return { day, at: unlockTime(day), status: day > calendar.available ? 'locked' : state?.completed ? 'complete' : state ? 'open' : 'available' };
    }) });
  }
  const dayMatch = path.match(/^\/api\/calendar\/([1-9]|1\d|2[0-4])(?:\/(open|complete))?$/);
  if (dayMatch) {
    const day = Number(dayMatch[1]);
    const action = dayMatch[2];
    if (post !== Boolean(action)) return error(405, 'Método no permitido.');
    if (day > calendar.available) return error(423, 'Este regalo sigue cerrado.');
    const row = await run('SELECT payload FROM content WHERE day = ?', day).first();
    if (!row) return error(503, 'Este regalo todavía está embalándose.');
    const content = JSON.parse(row.payload);
    if (action === 'open') await run('INSERT INTO progress (day, opened) VALUES (?, ?) ON CONFLICT(day) DO NOTHING', day, realNow).run();
    let progress = await run('SELECT opened, completed, answer FROM progress WHERE day = ?', day).first();
    if (!progress) return error(409, 'Primero abre el regalo.');
    const editable = ['nails', 'choices', 'choice'].includes(content.game?.type);
    if (action === 'complete' && (!progress.completed || editable)) {
      if (!validResult(content.game, body.answer, realNow - progress.opened)) return error(422, 'Floppy aún no puede dar este reto por terminado.');
      await run('UPDATE progress SET completed = COALESCE(completed, ?), answer = ? WHERE day = ? AND (completed IS NULL OR ?)',
        realNow, JSON.stringify(body.answer ?? null), day, Number(editable)).run();
      progress = await run('SELECT completed, answer FROM progress WHERE day = ?', day).first();
    }
    const completed = Boolean(progress.completed || action === 'complete');
    const { clues, reward, ending, reactions, game, ...visible } = content;
    const { solution, order, minimum, ...play } = game ?? {};
    return json({ ...visible, day, game: game ? play : null, completed, answer: progress.answer ? JSON.parse(progress.answer) : null,
      ...(completed ? { clues, reward, ending, reactions } : {}) });
  }
  if (!post && (path === '/api/mysteries' || path === '/api/rewards')) {
    const { results } = await run(
      'SELECT p.day, p.completed, c.payload, r.redeemed FROM progress p JOIN content c ON c.day = p.day LEFT JOIN redemptions r ON r.day = p.day WHERE p.completed IS NOT NULL AND p.day <= ? ORDER BY p.day', calendar.available).all();
    if (path.endsWith('rewards')) return json(results.flatMap((row) => {
      const reward = JSON.parse(row.payload).reward;
      return reward ? [{ ...reward, day: row.day, earned: row.completed, redeemed: row.redeemed }] : [];
    }));
    const theories = calendar.available >= 23 ? (await run('SELECT id, text FROM theories').all()).results : [];
    return json({ theories, canWrite: calendar.available >= 23, clues: results.flatMap((row) => JSON.parse(row.payload).clues ?? []) });
  }
  const theory = path.match(/^\/api\/mysteries\/([1-3])\/theory$/);
  if (post && theory) {
    if (calendar.available < 23) return error(423, 'El expediente aún está cerrado.');
    if (typeof body.text !== 'string' || body.text.length > 500) return error(400, 'Escribe hasta 500 caracteres.');
    await run('INSERT INTO theories VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET text = excluded.text', Number(theory[1]), body.text.trim()).run();
    return json({ ok: true });
  }
  const redeem = path.match(/^\/api\/rewards\/([1-9]|1\d|2[0-4])\/redeem$/);
  if (post && redeem) {
    const day = Number(redeem[1]);
    if (day > calendar.available) return error(423, 'Ese cupón aún no está disponible.');
    const result = await run(
      "INSERT INTO redemptions SELECT p.day, ? FROM progress p JOIN content c ON c.day = p.day WHERE p.day = ? AND p.completed IS NOT NULL AND json_type(c.payload, '$.reward') = 'object' ON CONFLICT(day) DO NOTHING RETURNING day",
      realNow, day).first();
    return result || await run('SELECT day FROM redemptions WHERE day = ?', day).first()
      ? json({ ok: true }) : error(404, 'Ese cupón aún no está disponible.');
  }
  return error(404, 'Floppy no encuentra esta página.');
}

export default {
  async fetch(request, env) {
    try { return await handle(request, env); }
    catch (exception) {
      console.error('Worker request failed', exception?.name);
      return error(500, 'Floppy está revisando qué ha pasado. Prueba otra vez.');
    }
  },
};

export { validResult };
