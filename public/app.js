import { playGame } from './games.js';
import { sound, audioSettings } from './sound.js';
import { request } from './api.js';

const root = document.querySelector('#root');
const dialog = document.querySelector('#modal');
const toast = document.querySelector('#toast');
const madridDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' });
const mysteries = ['El visitante misterioso', 'Lo que nunca se marchita', 'Una noche especial'];
const blocked = ['Paciencia, Desi.', 'Floppy tiene órdenes de no dejarte pasar.', 'Ni con el poder de los titanes puedes abrir esto todavía.', 'Los regalos no se consiguen haciendo trampas.', 'El departamento de novios responsables ha bloqueado este acceso.', 'La curiosidad mató al gato, pero Floppy está perfectamente.'];
const wrong = ['Floppy sospecha de ti.', 'Acceso denegado por el Cuerpo de Exploración.', 'Ni Eren ha conseguido entrar.', 'Esa contraseña ha sido más rechazada que mi primer beso.', 'Vuelve a intentarlo, infiltrada.'];
const floppy = ['He supervisado los regalos. Todo correcto.', 'Abel no me ha pagado por hacer esto.', 'Mis condiciones laborales incluyen chuches.', 'Guau. Sigo de servicio.', 'Desi, vuelve mañana.'];
const random = (items) => items[Math.floor(Math.random() * items.length)];
let calendar, measured, toastTimer, disposeGame, panelVersion = 0, pokes = 0, suspicions = 0;

export function node(tag, name, ...children) {
  const item = document.createElement(tag);
  if (name) item.className = name;
  item.append(...children.flat().filter((child) => child != null));
  return item;
}

export function button(text, fn, className = 'pill') {
  const item = node('button', className, text);
  item.type = 'button';
  item.onclick = fn;
  return item;
}

function art(name, alt = '') {
  const image = node('img');
  image.src = '/' + name + '.svg';
  image.alt = alt;
  return image;
}

async function api(path, body) {
  try { return await request(path, body); }
  catch (error) {
    if (error.status === 401 && path !== '/auth/login') {
      const expired = Boolean(calendar);
      welcome();
      if (expired) notify('Tu sesión ha caducado. Vuelve a entrar para continuar.');
    }
    throw error;
  }
}

function notify(text) {
  toast.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 4300);
}

function showPanel(className = '') {
  disposeGame?.();
  disposeGame = null;
  dialog.className = className;
  dialog.setAttribute('aria-label', 'La Navidad de Desi');
  const content = node('section');
  const close = button('×', () => dialog.close(), 'close');
  close.setAttribute('aria-label', 'Cerrar');
  dialog.replaceChildren(close, content);
  if (!dialog.open) dialog.showModal();
  return { content, version: ++panelVersion };
}
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  panelVersion++;
  disposeGame?.();
  disposeGame = null;
});

function welcome() {
  calendar = null;
  if (dialog.open) dialog.close();
  const field = node('input');
  field.id = 'password';
  field.type = 'password';
  field.autocomplete = 'current-password';
  field.required = true;
  const label = node('label', '', 'Contraseña');
  label.htmlFor = field.id;
  const submit = button('Entrar en mi Navidad', null, 'primary');
  submit.type = 'submit';
  const warning = node('p', 'dialog-error');
  warning.setAttribute('role', 'alert');
  const form = node('form', '', label, field, submit, warning);
  form.onsubmit = async (event) => {
    event.preventDefault();
    submit.disabled = true;
    warning.textContent = '';
    try {
      await api('/auth/login', { password: field.value });
      sound('open');
      await refresh();
    } catch (error) {
      warning.textContent = error.status === 401 ? random(wrong) : error.message;
      field.select();
    } finally { submit.disabled = false; }
  };
  root.replaceChildren(node('section', 'welcome', art('floppy', 'Floppy con gorro de Papá Noel'),
    node('p', 'lights', '✦ · ✧ · ✦'), node('h1', '', 'La Navidad de Desi'),
    node('p', '', 'Acceso exclusivo para una persona muy especial.'),
    node('p', '', 'Si no eres Desi, Floppy ya ha sido avisado.'), form,
    button('Sonido', openAudio, 'link')));
}

function countdown(at) {
  const seconds = Math.max(0, Math.ceil((at - (calendar.now + performance.now() - measured)) / 1000));
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map((number, i) => number + [' d', ' h', ' min', ' s'][i]).join(' ');
}

function tick() {
  if (!calendar) return;
  document.querySelectorAll('[data-countdown]').forEach((item) => { item.textContent = countdown(Number(item.dataset.countdown)); });
  const now = calendar.now + performance.now() - measured;
  if (((calendar.next && now >= calendar.next) || madridDate.format(now) !== madridDate.format(calendar.now)) && !tick.pending) {
    tick.pending = true;
    refresh().catch(() => {}).finally(() => { setTimeout(() => { tick.pending = false; }, 2500); });
  }
}
setInterval(tick, 1000);
function timer(at) {
  const item = node('strong', '', countdown(at));
  item.dataset.countdown = at;
  return item;
}

async function refresh(render = true) {
  try {
    calendar = await api('/calendar');
    measured = performance.now();
    if (render) home();
  } catch (error) {
    if (error.status !== 401) throw error;
  }
}

function home() {
  const hour = Number(new Intl.DateTimeFormat('es', { timeZone: 'Europe/Madrid', hour: 'numeric', hourCycle: 'h23' }).format(calendar.now));
  const hero = node('header', 'hero', node('div', 'lights', '✷ · ✦ · ✧ · ✦ · ✷'),
    node('p', 'eyebrow', hour < 13 ? 'Buenos días, Desi' : hour < 20 ? 'Buenas tardes, Desi' : 'Buenas noches, Desi'),
    node('h1', '', 'La Navidad de Desi'),
    node('p', '', '24 días, 24 sorpresas y un novio que, sorprendentemente, se ha organizado con tiempo.'),
    node('nav', 'actions', button('Operación Navidad', openMysteries), button('Mis cupones', openRewards), button('Sonido', openAudio)));
  const count = calendar.days.filter((day) => day.status === 'complete').length;
  const early = calendar.available === (calendar.current ?? 0) + 1;
  const today = calendar.days.find((day) => day.day === (early ? calendar.available : calendar.current));
  const featured = today ?? calendar.days.find((day) => ['available', 'open'].includes(day.status))
    ?? calendar.days.findLast((day) => day.status === 'complete');
  const spotlight = featured && featured.status !== 'locked' ? node('section', 'today-card',
    node('div', 'today-copy', node('p', 'eyebrow', 'Diciembre · ' + featured.day),
      node('h2', '', featured.status === 'complete' ? 'Un recuerdo para volver' : early ? 'Tu regalo de mañana' : today ? 'Tu regalo de hoy' : 'Un regalo te espera'),
      node('p', '', featured.status === 'complete' ? 'Lo bonito también se puede vivir otra vez.' : 'Un ratito para ti. Floppy ya ha preparado el lazo.'),
      button(featured.status === 'complete' ? 'Volver al día ' + featured.day : early ? 'Abrir el regalo del día ' + featured.day : today ? 'Abrir el regalo de hoy' : 'Abrir el día ' + featured.day,
        () => openDay(featured), 'primary')), art(featured.status === 'complete' ? 'floppy-happy' : 'gift')) : null;
  const progress = node('progress', 'progress', count + ' de 24');
  progress.max = 24;
  progress.value = count;
  progress.setAttribute('aria-label', 'Sorpresas completadas');
  const status = node('section', 'status', node('p', 'eyebrow', calendar.current ? calendar.current + ' de diciembre' : 'Diciembre de 2026'),
    calendar.next ? node('p', '', calendar.available ? 'Próximo regalo en ' : 'Empezamos en ', timer(calendar.next)) : node('p', '', 'Los 24 regalos ya están disponibles.'),
    progress, node('p', '', count + ' de 24 sorpresas completadas'));
  const icons = { locked: art('lock'), available: '✦', open: '✉', complete: '♥' };
  const labels = { locked: 'bloqueado', available: 'disponible', open: 'abierto, pendiente', complete: 'completado' };
  const grid = node('section', 'grid');
  grid.setAttribute('aria-label', 'Calendario de adviento');
  for (const day of calendar.days) {
    const cell = button([node('span', '', day.status === 'locked' ? icons.locked.cloneNode() : icons[day.status]), node('b', '', String(day.day))], () => openDay(day), 'day ' + day.status);
    cell.setAttribute('aria-label', 'Día ' + day.day + ', ' + labels[day.status]);
    if (day.day === calendar.current) cell.setAttribute('aria-current', 'date');
    grid.append(cell);
  }
  const message = node('p', '', 'Floppy · Director de seguridad y supervisor de regalos.');
  const portrait = art(hour < 8 || hour > 22 ? 'floppy-sleep' : 'floppy', 'Hablar con Floppy');
  const mascot = button(portrait, () => {
    pokes++;
    message.textContent = pokes % 4 === 0 ? 'Vale, Desi, ya sé que soy adorable. Tengo trabajo.' : random(floppy);
    portrait.src = '/floppy-' + ['watch', 'happy', 'reindeer', 'guard'][pokes % 4] + '.svg';
    mascot.animate?.([{ transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }, { transform: 'none' }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 260 });
  });
  root.replaceChildren(...[hero, spotlight, status,
    node('div', 'calendar-heading', node('h2', '', 'Tu pequeño diciembre'), node('p', '', 'Cada ventanita guarda un momento.')),
    grid, node('aside', 'mascot', mascot, message), node('footer', 'fine',
    button('Cerrar sesión', async () => { try { await api('/auth/logout', {}); welcome(); } catch (error) { notify(error.message); } }, 'link'))].filter(Boolean));
}

async function openDay(day) {
  if (day.status === 'locked') {
    const { content } = showPanel();
    suspicions++;
    const guard = art(suspicions % 3 === 0 ? 'floppy-watch' : 'floppy-guard', '');
    guard.width = 82;
    content.append(guard, node('h2', '', suspicions % 3 === 0 ? 'Floppy sospecha' : 'Día ' + day.day),
      node('p', '', random(blocked)), node('p', '', 'Se abre en ', timer(day.at)));
    return;
  }
  const { content, version } = showPanel();
  content.textContent = 'Desatando el lazo…';
  sound('open');
  try {
    const data = await api('/calendar/' + day.day + '/open', {});
    await refresh();
    if (version === panelVersion) renderDay(content, version, data);
  } catch (error) { if (version === panelVersion) content.textContent = error.message; }
}

function envelope(text, after = () => {}) {
  const holder = node('div', 'envelope-holder');
  const seal = node('span', 'wax-seal', '♥');
  seal.setAttribute('aria-hidden', 'true');
  const open = button([node('span', 'envelope-to', 'Para Desi'), seal, node('span', 'envelope-prompt', 'Abrir el sobre')], () => {
    const letter = node('div', 'story letter', text);
    letter.tabIndex = -1;
    holder.replaceChildren(letter);
    letter.focus({ preventScroll: true });
    after();
  }, 'envelope');
  open.setAttribute('aria-label', 'Abrir el sobre');
  holder.append(open);
  return holder;
}

function renderDay(content, version, data) {
  dialog.setAttribute('aria-label', data.title);
  const prefix = '/calendar/' + data.day;
  content.className = data.layout === 'night' || data.layout === 'finale' ? data.layout : '';
  const activity = node('div');
  const result = node('div');
  const warning = node('p', 'dialog-error');
  warning.setAttribute('role', 'alert');
  let saving = false;
  const finish = async (answer) => {
    if (saving || version !== panelVersion) return;
    if (data.completed && answer == null) return;
    const savedAnswer = structuredClone(answer);
    saving = true;
    warning.replaceChildren();
    try {
      const editable = ['nails', 'choices', 'choice'].includes(data.game?.type);
      const updated = data.completed && !editable ? data : await api(prefix + '/complete', { answer: savedAnswer });
      if (version !== panelVersion) return;
      if (!data.completed) sound('win');
      const first = !data.completed;
      data = updated;
      renderResult(result, data, first, savedAnswer);
      if (!['letter', 'finale'].includes(data.layout)) result.scrollIntoView({ block: 'nearest' });
      await refresh().catch((error) => notify('La sorpresa está guardada. ' + error.message));
      if (version !== panelVersion) return;
      const completed = calendar?.days.filter((entry) => entry.status === 'complete').length;
      if (first && [6, 12, 18, 24].includes(completed)) result.append(node('p', 'confetti', '✦ ' + Math.round(completed / 24 * 100) + ' % del calendario ✦'));
    } catch (error) {
      if (version !== panelVersion) return;
      warning.textContent = error.message;
      if (!error.status || error.status >= 500 || error.status === 429 || error.retryable) {
        warning.append(' ', button('Reintentar guardado', () => finish(savedAnswer)));
      }
    }
    finally { saving = false; }
  };
  const letter = data.layout === 'letter';
  content.replaceChildren(node('p', 'eyebrow', 'Diciembre · ' + data.day),
    node('h2', '', data.title), letter ? '' : node('p', 'story', data.intro), activity, warning, result);
  if (data.layout === 'night') {
    const skyline = art('skyline');
    skyline.className = 'skyline';
    activity.before(skyline);
  }
  if (letter) activity.append(envelope(data.intro, () => finish(null)));
  else if (data.layout === 'dossier') {
    const details = node('div');
    activity.append(details, button('Archivar expediente', () => finish(null), 'primary'));
    const finale = calendar.days[23].at;
    if (calendar.now < finale) activity.prepend(node('p', '', 'Nochebuena en ', timer(finale)));
    drawMysteries(details).catch((error) => { details.textContent = error.message; });
  } else if (data.game) {
    const skip = data.game.skip;
    const tools = { node, button, art, sound };
    let finalLetter;
    disposeGame = playGame(activity, data.game, data, (answer) => {
      if (data.layout !== 'finale' || answer === 'skip') {
        finish(answer);
        return;
      }
      if (!finalLetter) {
        finalLetter = envelope(data.letter, () => finish(answer));
        activity.append(finalLetter);
      }
      finalLetter.scrollIntoView({ block: 'nearest' });
    }, tools);
    if (skip && !data.completed) {
      const pass = button('Pasar este reto', () => finish('skip'), 'link');
      pass.hidden = true;
      activity.append(pass);
      setTimeout(() => { pass.hidden = false; }, skip * 1000);
    }
  } else if (!data.completed) activity.append(button('Guardar mi cupón', () => finish(null), 'primary'));
  if (data.completed) renderResult(result, data, false, data.answer);
  if (Array.isArray(data.tracks)) {
    const tracks = node('ul', 'music-links');
    for (const track of data.tracks) {
      let url;
      try { url = new URL(track.url); } catch { continue; }
      if (url.protocol !== 'https:' || !['open.spotify.com', 'www.youtube.com'].includes(url.hostname)) continue;
      const link = node('a', '', track.title + ' · ' + (url.hostname === 'open.spotify.com' ? 'Spotify' : 'YouTube'));
      link.href = url.href;
      tracks.append(node('li', '', link));
    }
    if (tracks.childElementCount) content.append(node('aside', 'file music-card', node('h3', '', 'Ponle música'), tracks));
  }
}

function renderResult(target, data, celebrate, answer) {
  target.className = 'result';
  target.replaceChildren();
  if (celebrate) {
    const mascot = art('floppy-party');
    mascot.width = 64;
    target.append(node('p', 'confetti', '✧ ♥ ✦ ♥ ✧'), mascot);
  }
  if (data.ending) target.append(node('p', data.layout === 'finale' ? 'story certificate' : 'story', data.ending));
  if (data.reactions && Array.isArray(answer)) target.append(node('p', '', data.reactions[answer.at(-1)]));
  if (data.game?.type === 'choice' && Number.isInteger(answer)) target.append(node('p', '', 'Propuesta guardada · ' + data.game.options[answer]));
  for (const clue of data.clues ?? []) target.append(node('blockquote', 'clue', clue.text));
  if (data.reward) target.append(node('article', 'ticket', node('h3', '', data.reward.title), node('p', '', data.reward.description), button('Ver mis cupones', openRewards)));
  if (!data.ending && !data.clues?.length && !data.reward) target.append(node('p', '', 'Sorpresa guardada. ♥'));
}

async function drawMysteries(target) {
  const data = await api('/mysteries');
  target.replaceChildren();
  for (const [index, title] of mysteries.entries()) {
    const id = index + 1;
    const clues = data.clues.filter((clue) => clue.id === id);
    const article = node('article', 'file', node('p', 'eyebrow', 'Misterio ' + ['I','II','III'][index]),
      node('h3', '', title), node('p', '', clues.length + ' de 4 pistas'));
    const image = art('gift', 'Caja misteriosa cerrada');
    image.width = 52;
    article.prepend(image);
    for (const clue of clues) article.append(node('blockquote', 'clue', clue.text));
    if (clues.length < 4) {
      const locks = node('p', 'clue-locks', ...Array.from({ length: 4 - clues.length }, () => art('lock')));
      locks.setAttribute('aria-label', 4 - clues.length + ' pistas cerradas');
      article.append(locks);
    }
    if (data.canWrite) {
      const label = node('label', '', 'Mi teoría');
      const input = node('textarea', 'field', data.theories.find((theory) => theory.id === id)?.text ?? '');
      input.id = 'theory-' + id;
      input.maxLength = 500;
      label.htmlFor = input.id;
      const feedback = node('p');
      feedback.setAttribute('role', 'status');
      article.append(label, input, button('Guardar teoría', async () => {
        try {
          await api('/mysteries/' + id + '/theory', { text: input.value });
          feedback.textContent = 'Floppy ha archivado tu sospecha.';
        } catch (error) { feedback.textContent = error.message; }
      }), feedback);
    }
    target.append(article);
  }
}

function openMysteries() {
  const { content } = showPanel();
  const body = node('div', '', 'Buscando pistas…');
  content.append(node('h2', '', 'Operación Navidad'), body);
  drawMysteries(body).catch((error) => { body.textContent = error.message; });
}
async function openRewards() {
  const { content } = showPanel();
  content.append(node('h2', '', 'Mis cupones'));
  try {
    const rewards = await api('/rewards');
    if (!rewards.length) content.append(node('p', '', 'Tus cupones aparecerán aquí cuando los encuentres.'));
    for (const reward of rewards) {
      const article = node('article', 'ticket', node('h3', '', reward.title), node('p', '', reward.description),
        node('p', '', 'Conseguido el ' + new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid' }).format(reward.earned)));
      if (reward.redeemed) article.append(node('p', '', 'Utilizado'));
      else {
        const act = node('div', 'actions');
        act.append(button('Canjear', () => act.replaceChildren(node('p', '', '¿Marco este cupón como utilizado?'),
          button('Confirmar', async () => {
            try { await api('/rewards/' + reward.day + '/redeem', {}); await openRewards(); }
            catch (error) { act.append(node('p', '', error.message)); }
          }, 'primary'), button('Cancelar', openRewards))));
        article.append(act);
      }
      content.append(article);
    }
  } catch (error) { content.append(node('p', '', error.message)); }
}
function openAudio() {
  const { content } = showPanel();
  content.append(node('h2', '', 'Sonido'), ...['music', 'effects'].map((key) => {
    const label = node('label', 'audio-option');
    const box = node('input');
    box.type = 'checkbox';
    box.checked = audioSettings.get(key);
    box.onchange = () => audioSettings.set(key, box.checked);
    label.append(box, key === 'music' ? ' Música instrumental' : ' Efectos de sonido');
    return node('p', '', label);
  }));
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && calendar) refresh().catch(() => {});
});
refresh().catch((error) => root.replaceChildren(node('p', 'loading', error.message), button('Reintentar', () => location.reload())));
