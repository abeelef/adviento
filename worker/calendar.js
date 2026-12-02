const madrid = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
});
const earlyUnlock = 2 * 60 * 60 * 1000;

export function unlockTime(day) {
  // December in Madrid is UTC+1: unlock at 22:00 on the preceding evening.
  return Date.UTC(2026, 11, day) - 3_600_000 - earlyUnlock;
}

export function calendarAt(now) {
  const date = madrid.format(now);
  const giftDate = madrid.format(now + earlyUnlock);
  const available = giftDate < '2026-12-01' ? 0
    : giftDate > '2026-12-24' ? 24 : Number(giftDate.slice(-2));
  return {
    now, available, current: date >= '2026-12-01' && date <= '2026-12-24' ? Number(date.slice(-2)) : null,
    next: available < 24 ? unlockTime(available + 1) : null,
  };
}
