import { api, say } from '/assets/site.js';

const token = new URLSearchParams(location.search).get('token');
const { ok, data } = token ? await api('/auth/verify-email', { method: 'POST', body: { token } }) : { ok: false, data: { detail: 'Open this page from the link in your email.' } };
say('verify-result', ok ? `Thank you, ${data.name}. You can sign in now.` : data.detail);
