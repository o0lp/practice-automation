import { byId, on, say } from '/assets/site.js';

on('locate', 'click', () => {
  say('location', 'Looking…');
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => say('location', `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`),
    ({ code }) => say('location', code === 1 ? 'You refused.' : 'Your location is not available.'), { timeout: 10_000 });
});
on('copy', 'click', async () => {
  try { await navigator.clipboard.writeText(byId('copy-source').textContent); say('clipboard-result', 'Copied.'); } catch { say('clipboard-result', 'The browser refused to copy.'); }
});
on('paste', 'click', async () => {
  try { say('clipboard-result', `Clipboard: ${await navigator.clipboard.readText()}`); } catch { say('clipboard-result', 'The browser refused to paste.'); }
});
on('notify', 'click', async () => {
  if (!('Notification' in window)) { say('notify-result', 'This browser has no notifications.'); return; }
  const answer = await Notification.requestPermission();
  if (answer === 'granted') {
    // Some mobile browsers only allow notifications from a service worker.
    try { new Notification('Practice Automation', { body: 'It worked.' }); } catch { /* The permission is what matters here. */ }
  }
  say('notify-result', `Permission: ${answer}`);
});
const connection = () => say('connection', navigator.onLine ? 'Online' : 'Offline');
for (const type of ['online', 'offline']) window.addEventListener(type, connection);
connection();
on('full-screen', 'click', async () => { if (document.fullscreenElement) await document.exitFullscreen(); else await byId('full-screen-area').requestFullscreen(); });
document.addEventListener('fullscreenchange', () => { say('full-screen-result', document.fullscreenElement ? 'On' : 'Off'); say('full-screen', document.fullscreenElement ? 'Leave full screen' : 'Go full screen'); });
