import { expect } from '@playwright/test';

// Only synthetic surprises: the private calendar is never needed by this suite.
export async function openDay(page, overrides = {}, handlers = {}) {
  let day = { day: 1, title: 'Sorpresa de prueba', intro: 'Una carta de prueba.', layout: 'letter', completed: false, answer: null, ...overrides };
  const state = { saves: [], calendarCalls: 0, errors: [] };
  page.on('pageerror', (error) => state.errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('desi-music', 'false');
    localStorage.setItem('desi-effects', 'false');
  });
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/calendar') {
      state.calendarCalls++;
      if (handlers.calendar && await handlers.calendar(route, state)) return;
      return route.fulfill({ json: {
        now: Date.now(), next: null, current: 1, available: 24,
        days: Array.from({ length: 24 }, (_, i) => ({ day: i + 1, at: 0, status: i ? 'available' : day.completed ? 'complete' : 'open' })),
      } });
    }
    if (path === '/api/calendar/1/open') return route.fulfill({ json: day });
    if (path === '/api/calendar/1/complete') {
      state.saves.push(route.request().postDataJSON().answer);
      if (handlers.complete && await handlers.complete(route, state)) return;
      day = { ...day, completed: true, answer: state.saves.at(-1), ending: 'Recuerdo guardado.' };
      return route.fulfill({ json: day });
    }
    if (path === '/api/rewards') return route.fulfill({ status: 401, json: { error: 'Necesitas iniciar sesión.' } });
    throw new Error('Petición inesperada: ' + path);
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^Día 1,/ }).click();
  await expect(page.getByRole('heading', { name: day.title })).toBeVisible();
  return state;
}

