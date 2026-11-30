const madrid = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function unlockTime(day) {
  return Date.UTC(2026, 11, day) - 3_600_000;
}

export function calendarAt(now) {
  const date = madrid.format(now);
  const available = date < '2026-12-01' ? 0
    : date > '2026-12-24' ? 24 : Number(date.slice(-2));
  return {
    now, available, current: date >= '2026-12-01' && date <= '2026-12-24' ? available : null,
    next: available < 24 ? unlockTime(available + 1) : null,
  };
}
