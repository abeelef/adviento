import { test, expect } from '@playwright/test';

import { openDay } from './fixtures.mjs';

test('permite guardar una carta tras perder la conexión sin volver a abrirla', async ({ page }) => {
  const state = await openDay(page, {}, { complete: async (route, state) => {
    if (state.saves.length !== 1) return false;
    await route.abort();
    return true;
  } });
  await page.getByRole('button', { name: 'Abrir el sobre' }).click();
  await expect(page.getByRole('alert')).toContainText('Comprueba tu conexión');
  await expect(page.getByText('Una carta de prueba.')).toBeVisible();
  await page.getByRole('button', { name: 'Reintentar guardado' }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
  await expect(page.getByRole('alert', { includeHidden: true })).toBeEmpty();
  await expect(page.locator('#modal')).not.toContainText('null');
  expect(state.saves).toEqual([null, null]);
  expect(state.errors).toEqual([]);
});

test('reabre una manicura saltada y conserva la respuesta al reintentar', async ({ page }) => {
  const state = await openDay(page, { layout: 'game', game: { type: 'nails' }, completed: true, answer: 'skip' }, {
    complete: async (route, state) => {
      if (state.saves.length !== 1) return false;
      await route.fulfill({ status: 503, json: { error: 'Vuelve a intentarlo.' } });
      return true;
    },
  });
  await expect(page.getByRole('button', { name: /^Uña / })).toHaveCount(5);
  await page.getByRole('button', { name: 'Guardar diseño' }).click();
  await expect(page.getByRole('button', { name: 'Reintentar guardado' })).toBeVisible();
  await page.getByRole('button', { name: 'Uña 1', exact: true }).click();
  await page.getByRole('button', { name: 'Reintentar guardado' }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
  expect(state.saves).toEqual([Array.from({ length: 5 }, () => [5, 0]), Array.from({ length: 5 }, () => [5, 0])]);
  expect(state.errors).toEqual([]);
});

test('distingue un guardado correcto de un fallo al refrescar el calendario', async ({ page }) => {
  const state = await openDay(page, {}, { calendar: async (route, state) => {
    if (state.calendarCalls < 3) return false;
    await route.abort();
    return true;
  } });
  await page.getByRole('button', { name: 'Abrir el sobre' }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
  await expect(page.locator('#toast')).toContainText('La sorpresa está guardada.');
  await expect(page.getByRole('button', { name: 'Reintentar guardado' })).toHaveCount(0);
  expect(state.saves).toHaveLength(1);
});

test('vuelve al acceso cuando la sesión caduca en un panel', async ({ page }) => {
  const state = await openDay(page);
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('button', { name: 'Mis cupones' }).click();
  await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible();
  await expect(page.locator('#toast')).toContainText('Tu sesión ha caducado');
  await expect(page.locator('#modal')).not.toBeVisible();
  expect(state.errors).toEqual([]);
});

test('explica una respuesta HTML del servidor y permite reintentar', async ({ page }) => {
  await openDay(page, {}, { complete: async (route, state) => {
    if (state.saves.length !== 1) return false;
    await route.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' });
    return true;
  } });
  await page.getByRole('button', { name: 'Abrir el sobre' }).click();
  await expect(page.getByRole('alert')).toContainText('no ha recibido una respuesta válida');
  await page.getByRole('button', { name: 'Reintentar guardado' }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
});

test('una respuesta incorrecta se corrige sin reintentar el mismo valor', async ({ page }) => {
  await openDay(page, { layout: 'game', game: { type: 'word' } }, { complete: async (route, state) => {
    if (state.saves.at(-1) === 'correcta') return false;
    await route.fulfill({ status: 422, json: { error: 'Floppy aún no puede dar este reto por terminado.' } });
    return true;
  } });
  await page.getByLabel('Respuesta del acertijo').fill('incorrecta');
  await page.getByRole('button', { name: 'Probar contraseña' }).click();
  await expect(page.getByRole('alert')).toContainText('Floppy aún no puede');
  await expect(page.getByRole('button', { name: 'Reintentar guardado' })).toHaveCount(0);
  await page.getByLabel('Respuesta del acertijo').fill('correcta');
  await page.getByRole('button', { name: 'Probar contraseña' }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
  await expect(page.getByRole('alert', { includeHidden: true })).toBeEmpty();
});

test('una petición bloqueada termina con un aviso y se puede reintentar', async ({ page }) => {
  let hanging;
  const state = await openDay(page, {}, { complete: async (route, state) => {
    if (state.saves.length !== 1) return false;
    hanging = route;
    return true;
  } });
  await page.clock.install();
  await page.getByRole('button', { name: 'Abrir el sobre' }).click();
  await expect.poll(() => state.saves.length).toBe(1);
  await page.clock.fastForward(15001);
  await expect(page.getByRole('alert')).toContainText('tardando demasiado');
  await hanging.abort();
  await page.getByRole('button', { name: 'Reintentar guardado' }).click();
  await expect(page.getByText('Recuerdo guardado.')).toBeVisible();
});
