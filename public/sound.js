let context, interval;
const notes = [76, 79, 81, null, 79, 74, 72, null, 74, 76, 79, 76, 74, null, 72, null];
const settings = { music: false, effects: true };
try { for (const key of Object.keys(settings)) { const value = localStorage.getItem('desi-' + key); if (value !== null) settings[key] = value === 'true'; } } catch {}
function startContext() {
  const Type = window.AudioContext || window.webkitAudioContext;
  if (!Type) return null;
  context ??= new Type();
  if (context.state === 'suspended') context.resume().catch(() => {});
  return context;
}
function note(midi, offset, duration, volume) {
  if (midi == null || !context) return;
  const start = context.currentTime + offset;
  const tone = context.createOscillator();
  const gain = context.createGain();
  tone.type = 'sine';
  tone.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + .02);
  gain.gain.exponentialRampToValueAtTime(.001, start + duration);
  tone.connect(gain).connect(context.destination);
  tone.start(start);
  tone.stop(start + duration);
}
function music() {
  clearInterval(interval);
  if (!settings.music || !startContext()) return;
  let index = 0;
  interval = setInterval(() => {
    if (!document.hidden) {
      note(notes[index], 0, .35, .045);
      if (index % 4 === 0) note([48,55,53,55][index / 4], 0, .55, .035);
    }
    index = (index + 1) % notes.length;
  }, 385);
}
export const audioSettings = {
  get: (key) => settings[key],
  set(key, value) {
    settings[key] = value;
    try { localStorage.setItem('desi-' + key, String(value)); } catch {}
    if (key === 'music') music();
  },
};
document.addEventListener('click', () => { if (settings.music && !interval) music(); }, { once: true });
export function sound(kind) {
  if (!settings.effects || !startContext()) return;
  const sequence = { open: [72, 81], win: [72, 76, 79, 84], tap: [81] }[kind] ?? [];
  sequence.forEach((value, i) => note(value, i * .085, .2, .08));
}
