import { $, api, say, showErrors } from '/assets/site.js';

const form = $('#forgot');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const { ok, data } = await api('/auth/forgot-password', { method: 'POST', body: { email: form.elements.email.value } });
  showErrors(form, data.errors);
  say('forgot-result', ok ? data.message : '');
});
