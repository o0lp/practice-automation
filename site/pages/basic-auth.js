import { $, api, byId, say } from '/assets/site.js';

$('#key-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const key = byId('api-key').value;
  const { ok, status, data } = await api('/schemes/api-key', { headers: key ? { 'x-api-key': key } : {} });
  say('key-result', ok ? 'Let in' : `${status}: ${data.detail}`);
});
