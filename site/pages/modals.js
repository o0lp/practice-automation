import { byId, h, on, say } from '/assets/site.js';

const modal = byId('modal');
on('open-modal', 'click', () => { modal.returnValue = ''; modal.showModal(); });
modal.addEventListener('click', ({ target }) => { if (target === modal) modal.close(); });
modal.addEventListener('close', () => say('modal-result', modal.returnValue === 'save' ? `Hello, ${byId('nickname').value}.` : 'You closed the dialog.'));

for (const [opener, dialog] of [['open-outer', 'outer'], ['open-inner', 'inner'], ['open-panel', 'panel']]) on(opener, 'click', () => byId(dialog).showModal());
for (const name of ['outer', 'inner', 'panel']) on(`close-${name}`, 'click', () => byId(name).close());

function toast(kind, text) {
  const message = h('div', { class: `notice row ${kind === 'error' ? 'bad' : ''}`, 'data-testid': 'toast', 'data-kind': kind }, text, h('button', { type: 'button', class: 'quiet', 'data-testid': 'close-toast', 'aria-label': 'Close message', onclick: () => message.remove() }, 'Close'));
  byId('toasts').append(message);
  if (kind === 'success') setTimeout(() => message.remove(), 3000);
}
on('toast-success', 'click', () => toast('success', 'Your changes were saved.'));
on('toast-error', 'click', () => toast('error', 'We couldn’t save your changes.'));
