let context;
const music = new Audio('/musica-navidad.wav');
music.loop = true;
music.preload = 'none';
const settings = { music: true, effects: true };
try { for (const key of Object.keys(settings)) { const value = localStorage.getItem('desi-' + key); if (value !== null) settings[key] = value === 'true'; } } catch {}
function startContext() {
  const Type = window.AudioContext || window.webkitAudioContext;
  if (!Type) return null;
  context ??= new Type();
  if (context.state !== 'running') context.resume().catch(() => {});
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
function playMusic() {
  if (!settings.music || document.hidden || !music.paused) return;
  music.play().catch(() => {});
}
export const audioSettings = {
  get: (key) => settings[key],
  set(key, value) {
    settings[key] = value;
    try { localStorage.setItem('desi-' + key, String(value)); } catch {}
    if (key === 'music') {
      if (value) playMusic();
      else music.pause();
    }
  },
};
document.addEventListener('click', () => {
  playMusic();
  if (settings.effects) startContext();
}, { capture: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) music.pause();
  else playMusic();
});
export function sound(kind) {
  if (!settings.effects || !startContext()) return;
  const sequence = { open: [72, 81], win: [72, 76, 79, 84], tap: [81] }[kind] ?? [];
  sequence.forEach((value, i) => note(value, i * .085, .2, .08));
}
