import { on, say } from '/assets/site.js';

on('throw', 'click', () => { say('trouble-result', 'An error was thrown.'); throw new Error('Practice error: the button broke'); });
on('reject', 'click', () => { say('trouble-result', 'A promise was rejected.'); Promise.reject(new Error('Practice rejection: nobody caught this')); });
on('log-error', 'click', () => { console.error('Practice console error'); say('trouble-result', 'An error was logged.'); });
on('log-warning', 'click', () => { console.warn('Practice console warning'); say('trouble-result', 'A warning was logged.'); });
on('missing', 'click', async () => { const { status } = await fetch('/assets/no-such-file.json'); say('trouble-result', `The server answered ${status}.`); });
