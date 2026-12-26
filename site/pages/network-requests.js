import { api, byId, on, say, wait } from '/assets/site.js';

let controller;
async function run(path, describe) {
  controller?.abort();
  const mine = controller = new AbortController();
  byId('cancel').disabled = false;
  say('request-result', 'Loading…');
  try {
    const reply = await api(path, { signal: mine.signal });
    say('request-result', reply.ok ? describe(reply.data) : `Error ${reply.status}: ${reply.data.detail ?? 'the request failed'}`);
  } catch (error) {
    if (controller === mine) say('request-result', error.name === 'AbortError' ? 'Cancelled.' : 'You seem to be offline.');
  }
  if (controller === mine) byId('cancel').disabled = true;
}
on('slow', 'click', () => run('/delay/3000', ({ delayedMs }) => `Loaded after ${delayedMs} ms.`));
on('long', 'click', () => run('/delay/10000', ({ delayedMs }) => `Loaded after ${delayedMs} ms.`));
on('fails', 'click', () => run('/unstable?rate=1', () => 'Loaded.'));
on('cancel', 'click', () => controller.abort());
on('retries', 'click', async ({ target }) => {
  target.disabled = true;
  const key = crypto.randomUUID();
  for (let attempt = 1; attempt <= 3; attempt++) {
    say('request-result', `Attempt ${attempt}…`);
    if ((await api(`/flaky/${key}?failures=2`)).ok) { say('request-result', `Worked on attempt ${attempt}.`); break; }
    await wait(500);
  }
  target.disabled = false;
});
on('start-job', 'click', async ({ target }) => {
  target.disabled = true;
  let { data: job } = await api('/jobs', { method: 'POST', body: { durationMs: 3000 } });
  while (job.status === 'queued' || job.status === 'running') {
    byId('job-progress').value = job.progress;
    say('job-status', job.status === 'queued' ? 'Queued' : `Running, ${job.progress}%`);
    await wait(400);
    ({ data: job } = await api(`/jobs/${job.id}`));
  }
  byId('job-progress').value = 100;
  say('job-status', job.result);
  target.disabled = false;
});
