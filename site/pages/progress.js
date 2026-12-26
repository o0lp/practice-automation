import { byId, on, say } from '/assets/site.js';

let value = 0;
let ticking;
on('bar-start', 'click', () => {
  clearInterval(ticking);
  value = 0;
  say('bar-result', '');
  ticking = setInterval(() => {
    value++;
    byId('bar').value = value;
    say('bar-value', `${value}%`);
    if (value === 100) { clearInterval(ticking); say('bar-result', 'Finished.'); }
  }, 60);
});
on('bar-stop', 'click', () => {
  if (value === 0 || value === 100) return;
  clearInterval(ticking);
  say('bar-result', value === 75 ? 'Exactly 75%.' : `Stopped ${Math.abs(75 - value)} away from 75%.`);
});

let left = 60_000;
let endsAt;
let timer;
function show() {
  const seconds = Math.ceil(Math.max(0, left) / 1000);
  say('countdown', `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`);
}
on('countdown-start', 'click', () => {
  clearInterval(timer);
  if (left <= 0) left = 60_000;
  endsAt = Date.now() + left;
  say('countdown-result', 'Running.');
  timer = setInterval(() => {
    left = endsAt - Date.now();
    show();
    if (left <= 0) { clearInterval(timer); say('countdown-result', 'The offer has ended.'); }
  }, 250);
});
on('countdown-pause', 'click', () => { clearInterval(timer); if (left > 0) say('countdown-result', 'Paused.'); });
