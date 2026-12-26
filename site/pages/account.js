import { api, byId, on, say } from '/assets/site.js';

const { ok, data } = await api('/auth/me');
byId('signed-in').hidden = !ok;
byId('signed-out').hidden = ok;
if (ok) {
  say('user-name', data.name);
  say('user-role', data.role);
  say('user-email', data.email);
}
on('open-admin', 'click', async () => {
  const reply = await api('/auth/admin');
  say('admin-result', reply.ok ? `${reply.data.message} There are ${reply.data.users} users.` : reply.data.detail);
});
on('sign-out', 'click', async () => { await api('/auth/logout', { method: 'POST' }); location.assign('/practice/login'); });
window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
