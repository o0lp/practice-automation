import { on, say } from '/assets/site.js';

on('alert', 'click', () => { alert('This is an alert.'); say('dialog-result', 'You closed the alert.'); });
on('confirm', 'click', () => say('dialog-result', confirm('Do you want to continue?') ? 'You chose OK.' : 'You chose Cancel.'));
on('prompt', 'click', () => { const name = prompt('What is your name?', 'Guest'); say('dialog-result', name === null ? 'You cancelled.' : `Hello, ${name}.`); });
on('late-alert', 'click', () => setTimeout(() => { alert('Sorry I’m late.'); say('dialog-result', 'You closed the late alert.'); }, 2000));

let unsaved = false;
on('draft', 'input', () => { unsaved = true; });
on('save-draft', 'click', () => { unsaved = false; });
window.addEventListener('beforeunload', (event) => { if (unsaved) event.preventDefault(); });
