import { $, api, say, showErrors } from '/assets/site.js';

const form = $('#reset');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const token = new URLSearchParams(location.search).get('token') ?? '';
  const { ok, data } = await api('/auth/reset-password', { method: 'POST', body: { token, password: form.elements.password.value } });
  showErrors(form, data.errors);
  say('reset-result', ok ? data.message : data.errors ? '' : data.detail);
  if (ok) form.hidden = true;
});
