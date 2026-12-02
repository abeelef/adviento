import { test, expect } from '@playwright/test';
import { openDay } from './fixtures.mjs';
import { validResult } from '../worker/index.js';
import { calendarAt, unlockTime } from '../worker/calendar.js';

async function fitsMobile(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const modal = page.locator('#modal');
  if (await modal.isVisible()) expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
}

test('el regalo de hoy abre una carta y se convierte en un recuerdo', async ({ page }, testInfo) => {
  await openDay(page, { title: 'Un ratito para ti', intro: 'Hoy toca parar un poquito.\n\nEsta carta de ejemplo guarda un momento bonito para volver a él cuando quieras.' });
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await fitsMobile(page);
  await page.screenshot({ path: testInfo.outputPath('calendario.png'), fullPage: true });
  await page.getByRole('button', { name: 'Abrir el regalo de hoy' }).click();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Un ratito para ti');
  await expect(page.getByText('Para Desi', { exact: true })).toBeVisible();
  await fitsMobile(page);
  await page.screenshot({ path: testInfo.outputPath('sobre.png') });
  await page.getByRole('button', { name: 'Abrir el sobre' }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Un recuerdo para volver' })).toBeVisible();
  await page.getByRole('button', { name: 'Volver al día 1', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abrir el sobre' })).toBeVisible();
});

test('memoria permite aprender de los fallos y completar las parejas', async ({ page }, testInfo) => {
  await page.addInitScript(() => { Math.random = () => .999; });
  const game = { type: 'count', skin: 'memory', items: ['★', '♥'], count: 2 };
  const state = await openDay(page, { title: 'Parejas bajo el árbol', layout: 'game', game });
  await page.clock.install();
  const cards = page.locator('.gamegrid button');
  await cards.nth(0).click();
  await cards.nth(1).click();
  await expect(page.getByText('No eran pareja.', { exact: false })).toBeVisible();
  await cards.nth(2).click();
  await expect(cards.nth(2)).toHaveText('✧');
  await page.clock.fastForward(1001);
  await expect(cards.nth(0)).toHaveText('✧');
  await cards.nth(0).click();
  await cards.nth(2).click();
  await expect(page.locator('.game-progress')).toContainText('1 de 2');
  await fitsMobile(page);
  await page.screenshot({ path: testInfo.outputPath('memoria.png') });
  await cards.nth(1).click();
  await cards.nth(3).click();
  await expect(page.getByText('Todas juntas.', { exact: false })).toContainText('3 intentos');
  await page.getByRole('button', { name: 'Terminar', exact: true }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
  expect(validResult(game, state.saves[0], 0)).toBe(true);
  expect(state.errors).toEqual([]);
});

test('el laberinto respeta su anchura y reinicia incluso después de llegar', async ({ page }, testInfo) => {
  const game = { type: 'maze', grid: ['....', '.##.', '....'] };
  const state = await openDay(page, { title: 'El paseo de Floppy', layout: 'game', game });
  expect(await page.locator('.maze').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(4);
  await page.getByRole('button', { name: 'Izquierda', exact: true }).click();
  await expect(page.locator('.game-progress')).toContainText('hay un seto');
  const walk = async () => {
    for (const direction of ['Derecha', 'Derecha', 'Derecha', 'Abajo', 'Abajo']) {
      await page.getByRole('button', { name: direction, exact: true }).click();
    }
  };
  await walk();
  await expect(page.locator('.game-progress')).toContainText('¡Floppy ha llegado! 5 pasos.');
  await page.getByRole('button', { name: 'Volver al inicio' }).click();
  await expect(page.getByRole('button', { name: 'Terminar', exact: true })).toHaveCount(0);
  await expect(page.locator('.game-progress')).toContainText('0 pasos');
  await fitsMobile(page);
  await page.screenshot({ path: testInfo.outputPath('laberinto.png') });
  await walk();
  await page.getByRole('button', { name: 'Terminar', exact: true }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
  expect(validResult(game, state.saves[0], 0)).toBe(true);
  expect(state.errors).toEqual([]);
});

test('la manicura pinta todas las uñas y admite un detalle diferente en cada una', async ({ page }, testInfo) => {
  const game = { type: 'nails' };
  const state = await openDay(page, { title: 'El salón de Desi', layout: 'game', game });
  await page.getByRole('button', { name: 'Granate', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Granate', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Estrella', exact: true }).click();
  await page.getByRole('button', { name: 'Pintar todas' }).click();
  await expect(page.getByRole('button', { name: 'Uña 5', exact: true })).toHaveText('★');
  await page.getByRole('button', { name: 'Rosa', exact: true }).click();
  await page.getByRole('button', { name: 'Corazón', exact: true }).click();
  await page.getByRole('button', { name: 'Uña 1', exact: true }).click();
  await fitsMobile(page);
  await page.locator('#modal').evaluate((el) => { el.scrollTop = 0; });
  await page.screenshot({ path: testInfo.outputPath('manicura.png') });
  await page.getByRole('button', { name: 'Guardar diseño' }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
  expect(state.saves[0]).toEqual([[0, 2], [1, 3], [1, 3], [1, 3], [1, 3]]);
  expect(validResult(game, state.saves[0], 0)).toBe(true);
  expect(state.errors).toEqual([]);
});

test('antes de diciembre no muestra un acceso a regalos futuros', async ({ page }) => {
  // Start directly at home with a calendar that has no unlocked days.
  await page.route('**/api/calendar', (route) => route.fulfill({ json: {
    now: Date.parse('2026-11-30T12:00:00Z'), current: null, available: 0, next: unlockTime(1),
    days: Array.from({ length: 24 }, (_, i) => ({ day: i + 1, at: unlockTime(i + 1), status: 'locked' })),
  } }));
  await page.goto('/');
  await expect(page.getByRole('button', { name: /^Día 1,/ })).toBeVisible();
  await expect(page.locator('.today-card')).toHaveCount(0);
  await fitsMobile(page);
});

for (const scenario of [
  { name: 'a las 22:00 destaca y abre el regalo de mañana', start: '2026-12-02T21:59:59+01:00', end: '2026-12-02T22:00:00+01:00', before: 'Tu regalo de hoy', after: 'Tu regalo de mañana', date: '2 de diciembre', action: 'Abrir el regalo del día 3' },
  { name: 'a medianoche cambia la fecha sin adelantar otro regalo', start: '2026-12-02T23:59:59+01:00', end: '2026-12-03T00:00:00+01:00', before: 'Tu regalo de mañana', after: 'Tu regalo de hoy', date: '3 de diciembre', action: 'Abrir el regalo de hoy' },
]) {
  test(scenario.name, async ({ page }) => {
    let now = Date.parse(scenario.start);
    await page.clock.install({ time: new Date(now) });
    await page.addInitScript(() => {
      localStorage.setItem('desi-music', 'false');
      localStorage.setItem('desi-effects', 'false');
    });
    await page.route('**/api/**', (route) => {
      if (new URL(route.request().url()).pathname === '/api/calendar/3/open') {
        return route.fulfill({ json: { day: 3, title: 'El regalo del día 3', layout: 'letter', intro: 'Ya puedes abrirlo.', completed: false } });
      }
      const calendar = calendarAt(now);
      return route.fulfill({ json: { ...calendar,
        days: Array.from({ length: 24 }, (_, i) => ({ day: i + 1, at: unlockTime(i + 1), status: i < calendar.available ? 'available' : 'locked' })),
      } });
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: scenario.before, exact: true })).toBeVisible();
    now = Date.parse(scenario.end);
    await page.clock.fastForward(1100);
    await expect(page.getByRole('heading', { name: scenario.after, exact: true })).toBeVisible();
    await expect(page.locator('.status .eyebrow')).toHaveText(scenario.date);
    await expect(page.getByRole('button', { name: 'Día 3, disponible', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Día 4, bloqueado', exact: true })).toBeVisible();
    await expect(page.locator('.status [data-countdown]')).toHaveAttribute('data-countdown', String(Date.parse('2026-12-03T22:00:00+01:00')));
    await page.getByRole('button', { name: scenario.action, exact: true }).click();
    await expect(page.getByRole('heading', { name: 'El regalo del día 3', exact: true })).toBeVisible();
  });
}
