const shuffled = (values) => {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export function playGame(host, game, day, complete, { node, button, art, sound }) {
  const guides = {
    memory: ['Parejas con cariño', 'Toca dos cartas y encuentra sus parejas. Si no coinciden, recuerda dónde estaban. Sin prisa.'],
    maze: ['Un paseo con Floppy', 'Lleva las huellitas hasta el regalo. Desliza por el jardín o usa las flechas. Puedes volver sobre tus pasos.'],
    nails: ['Tu pequeño salón', 'Elige un color y un detalle; después toca la uña que quieras pintar. Tu diseño, tus reglas.'],
    sequence: ['Cada pieza en su sitio', 'Toca una pieza y después su hueco. Las que encajen se quedarán en dorado.'],
    collection: ['Un pequeño descubrimiento', 'Toca cada elemento para descubrirlo. Puedes volver a tocarlo para leerlo otra vez.'],
    choices: ['Aquí mandas tú', 'Elige lo que más te apetezca. Puedes revisar tus respuestas antes de guardarlas.'],
    choice: ['Aquí mandas tú', 'Elige tu propuesta favorita y guárdala. Puedes cambiar de idea cuando quieras.'],
    word: ['Una palabra abre la puerta', 'Lee la pista y escribe tu respuesta. Puedes probar tantas veces como quieras.'],
    scratch: ['Un poquito de magia', 'Desliza el dedo para rascar las casillas, o tócalas una a una.'],
    garden: ['Haz crecer tu jardín', 'Toca cada maceta para llenarla de flores. Una a una, a tu ritmo.'],
    match: ['Tal para cual', 'Elige un elemento de la izquierda y busca su pareja a la derecha.'],
    chase: ['Que no se escape el amor', 'Atrapa el corazón con un toque antes de que cambie de sitio. Cada acierto cuenta.'],
    catch: ['Chuches para Floppy', 'Toca el carril por el que cae la chuche y espera a que llegue hasta Floppy.'],
    expedition: ['Una pequeña expedición', 'Toca el camino con suministros y esquiva los obstáculos.'],
    rhythm: ['A tu propio ritmo', 'Toca el pad iluminado. Si se te pasa, espera al siguiente: no pierdes lo conseguido.'],
  };
  const guide = guides[game.skin] ?? guides[game.type];
  if (guide) host.append(node('aside', 'game-guide', node('p', 'eyebrow', 'Cómo se juega'), node('h3', '', guide[0]), node('p', '', guide[1])));
  const board = node('div', 'playfield');
  board.dataset.game = game.skin ?? game.type;
  host.append(board);
  let stop = () => {};
  const finish = (value) => {
    stop();
    complete(value);
  };
  const submit = (value) => board.append(button('Terminar', () => finish(value), 'primary'));
  const counted = () => submit(Array.from({ length: game.count }, (_, i) => i));
  const indices = (items) => items.map((_, i) => i);
  const stat = node('div', 'game-progress');
  stat.setAttribute('role', 'status');
  const update = (n, total) => {
    const meter = node('progress');
    meter.max = total;
    meter.value = n;
    meter.setAttribute('aria-hidden', 'true');
    stat.replaceChildren(node('p', '', n + ' de ' + total + (n === total ? ' · ¡Lo tienes!' : ' · A tu ritmo')), meter);
  };

  if (game.type === 'choices' || game.type === 'choice') {
    const questions = game.questions ?? [{ text: '¿Qué propones?', options: game.options }];
    const values = Array.isArray(day.answer) ? [...day.answer] : Number.isInteger(day.answer) ? [day.answer] : [];
    let index = 0;
    function draw() {
      const current = questions[index];
      const choices = node('div', 'choice');
      board.replaceChildren(node('p', 'eyebrow', 'Pregunta ' + (index + 1) + ' de ' + questions.length),
        node('h3', '', current.text), choices);
      current.options.forEach((text, option) => {
        const element = button(text, () => {
          values[index] = option;
          if (index + 1 < questions.length) {
            index++;
            draw();
          } else {
            draw();
          }
        }, values[index] === option ? 'primary' : 'option');
        element.setAttribute('aria-pressed', String(values[index] === option));
        choices.append(element);
      });
      if (index) board.append(button('Anterior', () => { index--; draw(); }, 'link'));
      if (values.length === questions.length) board.append(button('Guardar mis respuestas', () => finish(game.type === 'choice' ? values[0] : values), 'primary'));
    }
    draw();
  } else if (game.type === 'word') {
    const input = node('input', 'field');
    input.type = 'text';
    input.maxLength = 40;
    input.setAttribute('aria-label', 'Respuesta del acertijo');
    const go = button('Probar contraseña', null, 'primary');
    go.type = 'submit';
    const form = node('form', '', input, go);
    form.onsubmit = (event) => {
      event.preventDefault();
      complete(input.value);
    };
    board.append(form);
  } else if (game.type === 'collection') {
    const found = new Set();
    const grid = node('div', game.skin === 'finale' ? 'boxes' : 'gamegrid');
    const message = node('p', 'clue');
    message.hidden = true;
    message.setAttribute('aria-live', 'polite');
    if (game.skin === 'finale') {
      const image = art('floppy', 'Floppy con gorro de Papá Noel');
      image.className = 'mascot-art';
      board.append(node('p', 'lights', '✷ · ✦ · ✧ · ✦ · ✷'), image);
    }
    board.append(grid, message, stat);
    update(0, game.items.length);
    game.items.forEach((item, index) => {
      const label = game.skin === 'hearts' ? '♥ ' + (index + 1) : game.skin === 'finale'
        ? [art('gift'), 'Misterio ' + ['I','II','III'][index]] : item;
      const tile = button(label, () => {
        found.add(index);
        tile.classList.add('found');
        if (game.skin !== 'seals') {
          message.textContent = item;
          message.hidden = false;
        }
        update(found.size, game.items.length);
        sound('open');
        if (found.size === game.items.length && !board.querySelector('.primary')) {
          if (game.skin === 'finale') board.append(button('Continuar al sobre', () => finish([...found]), 'primary'));
          else submit([...found]);
        }
      });
      grid.append(tile);
    });
  } else if (game.type === 'sequence') {
    const pieces = node('div', 'targets');
    const slots = node('div', 'targets');
    const surface = node('div', game.skin, slots, pieces, stat);
    const order = shuffled(indices(game.items));
    const placed = new Array(game.items.length).fill(null);
    let selected = null;
    function draw() {
      slots.replaceChildren(...game.items.map((item, i) => button(item, () => {
        if (selected === null || placed[i] != null) return;
        if (selected !== i) { stat.textContent = 'Prueba en otro hueco.'; return; }
        placed[i] = selected;
        selected = null;
        sound('open');
        draw();
        if (placed.every((value) => value != null)) submit(placed);
      }, placed[i] == null ? 'slot ghost' : 'slot fitted')));
      pieces.replaceChildren(...order.filter((i) => !placed.includes(i)).map((i) => button(game.items[i], () => {
        selected = i;
        draw();
      }, selected === i ? 'selected' : '')));
      update(placed.filter((value) => value != null).length, game.items.length);
    }
    board.append(surface);
    draw();
  } else if (game.type === 'maze') {
    const width = game.grid[0].length;
    const flat = game.grid.join('');
    const path = [0];
    const grid = node('div', 'maze');
    grid.style.gridTemplateColumns = `repeat(${width}, minmax(0, 1fr))`;
    grid.setAttribute('aria-hidden', 'true');
    const arrows = node('div', 'directions');
    let moves = 0;
    let done;
    const steps = { ArrowLeft: -1, ArrowUp: -width, ArrowDown: width, ArrowRight: 1 };
    function draw() {
      grid.replaceChildren(...[...flat].map((cell, index) => node('span', cell === '#' ? 'wall' : index === path.at(-1) ? 'current' : path.includes(index) ? 'visited' : '',
        index === path.at(-1) ? '🐾' : index === flat.length - 1 ? '🎁' : path.includes(index) ? '·' : '')));
      stat.textContent = path.at(-1) === flat.length - 1 ? '¡Floppy ha llegado! ' + moves + ' pasos.'
        : moves + ' pasos · Fila ' + (Math.floor(path.at(-1) / width) + 1) + ', columna ' + (path.at(-1) % width + 1);
    }
    function step(key) {
      const n = path.at(-1);
      const next = n + steps[key];
      if (n === flat.length - 1) return;
      if (flat[next] !== '.' || (Math.abs(steps[key]) === 1 && Math.floor(n / width) !== Math.floor(next / width))) {
        stat.textContent = 'Por ahí hay un seto. Prueba otro camino.';
        return;
      }
      if (path.includes(next)) path.splice(path.indexOf(next) + 1);
      else path.push(next);
      moves++;
      draw();
      if (next === flat.length - 1) {
        sound('win');
        done = button('Terminar', () => finish([...path]), 'primary');
        board.append(done);
      }
    }
    const keydown = (event) => {
      if (!(event.key in steps)) return;
      event.preventDefault();
      step(event.key);
    };
    document.addEventListener('keydown', keydown);
    let origin = null;
    grid.addEventListener('pointerdown', (event) => {
      origin = [event.clientX, event.clientY];
      grid.setPointerCapture(event.pointerId);
    });
    grid.addEventListener('pointercancel', () => { origin = null; });
    grid.addEventListener('pointermove', (event) => {
      if (!origin) return;
      const dx = event.clientX - origin[0], dy = event.clientY - origin[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) < grid.clientWidth / width * .65) return;
      step(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dy > 0 ? 'ArrowDown' : 'ArrowUp'));
      origin = [event.clientX, event.clientY];
    });
    grid.addEventListener('pointerup', () => { origin = null; });
    stop = () => document.removeEventListener('keydown', keydown);
    for (const [i, key] of Object.keys(steps).entries()) {
      const control = button(['←','↑','↓','→'][i], () => step(key));
      control.setAttribute('aria-label', ['Izquierda','Arriba','Abajo','Derecha'][i]);
      arrows.append(control);
    }
    board.append(grid, stat, arrows, button('Volver al inicio', () => {
      path.splice(0, path.length, 0);
      moves = 0;
      done?.remove();
      draw();
    }, 'link'));
    draw();
  } else if (game.type === 'nails') {
    const paint = ['#e397ac','#ad254d','#e0677d','#d5a35b','#a668a4','#f2caab'];
    const decorations = ['', '✧', '♥', '★', '❄'];
    const polish = Array.isArray(day.answer) ? day.answer.map((row) => [...row]) : Array.from({ length: 5 }, () => [5, 0]);
    let colour = 0;
    let decor = 0;
    const hand = node('div', 'hand');
    const palette = node('div', 'targets polish-palette');
    const extras = node('div', 'targets');
    const names = ['Rosa', 'Granate', 'Coral', 'Dorado', 'Malva', 'Natural'];
    function draw() {
      hand.replaceChildren(...polish.map(([c, d], i) => {
        const nail = button(decorations[d], () => { polish[i] = [colour, decor]; draw(); });
        nail.style.backgroundColor = paint[c];
        nail.setAttribute('aria-label', 'Uña ' + (i + 1));
        return nail;
      }));
      palette.replaceChildren(...names.map((name, i) => {
        const swatch = node('span', 'polish-swatch');
        swatch.style.backgroundColor = paint[i];
        swatch.setAttribute('aria-hidden', 'true');
        const option = button([swatch, name], () => { colour = i; draw(); }, colour === i ? 'selected' : '');
        option.setAttribute('aria-pressed', String(colour === i));
        return option;
      }));
      extras.replaceChildren(...['Lisa','Brillo','Corazón','Estrella','Copo'].map((name, i) => {
        const option = button(name, () => { decor = i; draw(); }, decor === i ? 'selected' : '');
        option.setAttribute('aria-pressed', String(decor === i));
        return option;
      }));
    }
    board.append(hand, node('p', 'eyebrow', '1 · Elige tu esmalte'), palette, node('p', 'eyebrow', '2 · Dale tu toque'), extras,
      button('Pintar todas', () => { for (let i = 0; i < 5; i++) polish[i] = [colour, decor]; draw(); }),
      button('Reiniciar', () => { for (let i = 0; i < 5; i++) polish[i] = [5, 0]; draw(); }, 'link'),
      button('Guardar diseño', () => complete(polish), 'primary'), button('Descargar imagen', () => {
        const canvas = node('canvas');
        canvas.width = 750;
        canvas.height = 380;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff4f8';
        ctx.fillRect(0, 0, 750, 380);
        ctx.fillStyle = '#80354d';
        ctx.font = '44px Georgia';
        ctx.fillText('El salón de uñas de Desi', 45, 70);
        polish.forEach(([c, d], i) => {
          ctx.fillStyle = paint[c];
          ctx.beginPath();
          ctx.roundRect(45 + i * 135, 125, 102, 175, 45);
          ctx.fill();
          ctx.fillStyle = '#522638';
          ctx.font = '44px Georgia';
          ctx.fillText(decorations[d], 74 + i * 135, 205);
        });
        const link = node('a');
        link.download = 'manicura-desi.png';
        link.href = canvas.toDataURL();
        link.click();
      }));
    draw();
  } else if (game.skin === 'memory') {
    const deck = shuffled([...game.items, ...game.items]);
    const grid = node('div', 'gamegrid');
    const found = new Set();
    let first = null;
    let busy = false;
    let timer;
    let attempts = 0;
    const feedback = node('p', 'game-feedback', 'Cada pareja empieza con una primera carta.');
    feedback.setAttribute('role', 'status');
    stop = () => clearTimeout(timer);
    const cards = deck.map((symbol, i) => button('✧', () => {
      if (busy || found.has(i) || first === i) return;
      cards[i].textContent = symbol;
      cards[i].setAttribute('aria-label', symbol);
      cards[i].classList.add('revealed');
      if (first === null) { first = i; feedback.textContent = 'Ahora busca su pareja.'; return; }
      attempts++;
      if (deck[first] === symbol) {
        found.add(first).add(i);
        cards[first].classList.add('found');
        cards[i].classList.add('found');
        first = null;
        sound('open');
        feedback.textContent = found.size === deck.length ? 'Todas juntas. ♥ ' + attempts + ' intentos, un recuerdo más.' : '¡Una pareja más! Llevas ' + attempts + ' intentos.';
        update(found.size / 2, game.count);
        if (found.size === deck.length) counted();
        return;
      }
      busy = true;
      feedback.textContent = 'No eran pareja. Quédate con sus sitios y vuelve a probar.';
      timer = setTimeout(() => {
        for (const at of [first, i]) {
          cards[at].textContent = '✧';
          cards[at].setAttribute('aria-label', 'Carta ' + (at + 1));
          cards[at].classList.remove('revealed');
        }
        busy = false;
        first = null;
      }, 1000);
    }));
    cards.forEach((card, i) => card.setAttribute('aria-label', 'Carta ' + (i + 1)));
    grid.append(...cards);
    board.append(grid, stat, feedback);
    update(0, game.count);
  } else if (game.skin === 'match') {
    const left = node('div', 'choice');
    const right = node('div', 'choice');
    const order = shuffled(indices(game.items));
    const used = new Set();
    let selected;
    const first = game.items.map((item, i) => button(item, () => {
      selected = i;
      first.forEach((element, index) => element.classList.toggle('primary', index === i));
    }));
    left.append(...first);
    right.append(...order.map((i) => button(game.items[i], (event) => {
      if (selected !== i) { stat.textContent = 'Esos dos no encajan.'; return; }
      used.add(i);
      event.currentTarget.disabled = true;
      first[i].disabled = true;
      selected = undefined;
      update(used.size, game.count);
      if (used.size === game.count) counted();
    })));
    board.append(node('div', 'match', left, node('p', 'lights', '✧'), right), stat);
    update(0, game.count);
  } else if (game.skin === 'scratch' || game.skin === 'garden') {
    const scratch = game.skin === 'scratch';
    const grid = node('div', 'gamegrid ' + game.skin);
    const done = new Set();
    function reveal(tile) {
      const key = Number(tile.dataset.index);
      if (done.has(key)) return;
      done.add(key);
      tile.textContent = (scratch ? ['✧','◆','✦'] : ['❀','✿','❁'])[key % 3];
      tile.classList.add('found');
      tile.setAttribute('aria-pressed', 'true');
      update(done.size, game.count);
      if (done.size === game.count) { sound('win'); counted(); }
    }
    for (let i = 0; i < game.count; i++) {
      const tile = button(scratch ? '▒' : '·', (event) => reveal(event.currentTarget));
      tile.dataset.index = i;
      tile.setAttribute('aria-label', (scratch ? 'Rascar casilla ' : 'Plantar flor ') + (i + 1));
      tile.setAttribute('aria-pressed', 'false');
      grid.append(tile);
    }
    if (scratch) grid.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'mouse' && !(event.buttons & 1)) return;
      const tile = document.elementFromPoint(event.clientX, event.clientY)?.closest('button[data-index]');
      if (tile && grid.contains(tile)) reveal(tile);
    });
    board.append(grid, stat);
    update(0, game.count);
  } else if (game.skin === 'chase') {
    const arena = node('div', 'arena');
    let catches = 0;
    const abel = node('b', 'chasing-heart', '♡');
    abel.setAttribute('aria-hidden', 'true');
    const heart = button('♥', () => {
      catches++;
      update(catches, game.count);
      if (catches >= game.count) {
        heart.disabled = true;
        clearInterval(timer);
        counted();
      } else move();
    });
    heart.setAttribute('aria-label', 'Atrapar el corazón');
    const move = () => {
      const left = Math.round(6 + Math.random() * 67);
      heart.style.setProperty('--left', left + '%');
      abel.style.setProperty('--left', Math.max(2, left - 12) + '%');
      heart.style.setProperty('--top', Math.round(5 + Math.random() * 66) + '%');
    };
    const timer = setInterval(move, 1600);
    stop = () => clearInterval(timer);
    move();
    arena.append(abel, heart);
    board.append(arena, stat);
    update(0, game.count);
  } else if (game.skin === 'catch') {
    const areas = node('div', 'lanes candy-field');
    let player = 1, lane = 0, count = 0;
    const dog = art('floppy-happy', '');
    dog.className = 'catcher';
    const candy = node('span', 'falling-candy');
    candy.setAttribute('aria-hidden', 'true');
    const controls = [0,1,2].map((at) => button('', () => {
      player = at;
      dog.style.left = (at + .5) * 100 / 3 + '%';
    }));
    const draw = () => controls.forEach((control, at) => {
      if (at === lane) control.append(candy);
      control.setAttribute('aria-label', ['Carril izquierdo','Carril central','Carril derecho'][at] + (at === lane ? ', chuche' : ''));
    });
    const timer = setInterval(() => {
      if (player === lane) {
        count++;
        sound('tap');
        update(count, game.count);
        if (count === game.count) { clearInterval(timer); controls.forEach((control) => { control.disabled = true; }); counted(); return; }
      }
      lane = (lane + 1 + Math.floor(Math.random() * 2)) % 3;
      draw();
    }, 1400);
    stop = () => clearInterval(timer);
    areas.append(...controls, dog);
    board.append(areas, stat);
    draw();
    update(0, game.count);
  } else if (game.skin === 'expedition' || game.skin === 'rhythm') {
    const rhythm = game.skin === 'rhythm';
    let count = 0, active = 1;
    const group = node('div', rhythm ? 'pads' : 'lanes');
    const controls = [0,1,2].map((at) => button('', () => {
      if (at !== active) { stat.textContent = rhythm ? 'Espera a que se ilumine tu pad.' : '¡Un obstáculo! Prueba por el otro lado.'; return; }
      count++;
      update(count, game.count);
      sound('tap');
      if (count === game.count) { stop(); controls.forEach((control) => { control.disabled = true; }); counted(); }
      else shift();
    }));
    const draw = () => controls.forEach((control, at) => {
      control.classList.toggle('beat', at === active);
      control.textContent = rhythm ? ['●','◆','✦'][at] : at === active ? '✧ Suministros' : '▥ Obstáculo';
      control.setAttribute('aria-label', rhythm ? 'Pad ' + (at + 1) + (at === active ? ', activo' : '') : control.textContent);
    });
    const shift = () => { active = (active + 1 + Math.floor(Math.random() * 2)) % 3; draw(); };
    if (rhythm) {
      board.classList.add('rhythm');
      const timer = setInterval(shift, 920);
      stop = () => clearInterval(timer);
    }
    group.append(...controls);
    board.append(group, stat);
    draw();
    update(0, game.count);
  }
  return () => stop();
}
