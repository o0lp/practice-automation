import { $, api, byId, say, showErrors, wait } from '/assets/site.js';

const [login, mfa] = [$('#login'), $('#mfa')];
let challenge;

function finish({ ok, data }) {
  if (ok) location.assign('/practice/account');
  else say('login-error', data.detail);
}
login.addEventListener('submit', async (event) => {
  event.preventDefault();
  const { username, password } = Object.fromEntries(new FormData(login));
  say('login-error', '');
  const errors = [...(username ? [] : [{ field: 'username', message: 'Enter your username.' }]), ...(password ? [] : [{ field: 'password', message: 'Enter your password.' }])];
  showErrors(login, errors);
  if (errors.length) return;
  const button = byId('sign-in');
  button.disabled = true;
  button.textContent = 'Signing in…';
  if (username === 'slow') await wait(3000);
  const reply = await api('/auth/login', { method: 'POST', body: { username, password } });
  button.disabled = false;
  button.textContent = 'Sign in';
  if (!reply.data.mfaRequired) { finish(reply); return; }
  ({ challenge } = reply.data);
  login.hidden = true;
  mfa.hidden = false;
  byId('code').focus();
});
mfa.addEventListener('submit', async (event) => {
  event.preventDefault();
  say('login-error', '');
  const reply = await api('/auth/mfa', { method: 'POST', body: { challenge, code: byId('code').value } });
  finish(reply.status === 422 ? { data: { detail: 'Enter the 6-digit code.' } } : reply);
});
