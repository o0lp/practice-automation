import { $, api, byId, on, say } from '/assets/site.js';

const KEY = 'practice-value';
const database = await new Promise((resolve, reject) => {
  const request = indexedDB.open('practice', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('values');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const query = (mode, run) => new Promise((resolve, reject) => {
  const request = run(database.transaction('values', mode).objectStore('values'));
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const places = {
  cookie: { get: () => decodeURIComponent(document.cookie.match(new RegExp(`(?:^|; )${KEY}=([^;]*)`))?.[1] ?? ''), set: (value) => { document.cookie = `${KEY}=${encodeURIComponent(value)}; path=/; max-age=3600; samesite=lax`; }, clear: () => { document.cookie = `${KEY}=; path=/; max-age=0`; } },
  local: { get: () => localStorage.getItem(KEY), set: (value) => localStorage.setItem(KEY, value), clear: () => localStorage.removeItem(KEY) },
  session: { get: () => sessionStorage.getItem(KEY), set: (value) => sessionStorage.setItem(KEY, value), clear: () => sessionStorage.removeItem(KEY) },
  database: { get: () => query('readonly', (store) => store.get(KEY)), set: (value) => query('readwrite', (store) => store.put(value, KEY)), clear: () => query('readwrite', (store) => store.delete(KEY)) },
};
async function show() { for (const [name, place] of Object.entries(places)) say(`stored-${name}`, (await place.get()) || 'Empty'); }
$('#store').addEventListener('submit', async (event) => { event.preventDefault(); await places[byId('place').value].set(byId('value').value); await show(); });
on('clear', 'click', async () => { for (const place of Object.values(places)) await place.clear(); await show(); });
window.addEventListener('storage', show);

on('set-httponly', 'click', async () => { await api('/cookies', { method: 'POST', body: { name: 'practice-secret', value: 'hidden', httpOnly: true } }); say('httponly-result', 'The server set it.'); });
on('check-httponly', 'click', async () => {
  const { data } = await api('/cookies');
  say('httponly-result', `Script: ${document.cookie.includes('practice-secret') ? 'found' : 'not found'}. Server: ${data.cookies['practice-secret'] ? 'found' : 'not found'}.`);
});
await show();
