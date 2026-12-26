import { api, byId, h, on, say } from '/assets/site.js';

async function refresh() {
  const { data } = await api('/mail');
  byId('no-mail').hidden = data.items.length > 0;
  byId('mail-list').replaceChildren(...data.items.map((mail) => h('li', { class: 'row', 'data-testid': 'mail' },
    h('button', { type: 'button', class: 'plain', onclick: () => open(mail.id) }, mail.subject), h('span', {}, mail.to), !mail.read && h('span', { class: 'tag' }, 'New'))));
}
async function open(id) {
  const { data } = await api(`/mail/${id}`);
  say('subject', data.subject);
  say('to', data.to);
  say('body', data.body);
  byId('mail-link').hidden = !data.link;
  if (data.link) byId('mail-link').href = data.link;
  byId('message').hidden = false;
  await refresh();
}
on('refresh', 'click', refresh);
on('empty', 'click', async () => { await api('/mail', { method: 'DELETE' }); byId('message').hidden = true; await refresh(); });
await refresh();
