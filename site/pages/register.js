import { $, api, say, showErrors } from '/assets/site.js';

const form = $('#register');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const { ok, data } = await api('/auth/register', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
  showErrors(form, data.errors);
  say('register-result', ok ? `We sent an email to ${data.email}. Open it to finish.` : '');
  if (ok) form.reset();
});
