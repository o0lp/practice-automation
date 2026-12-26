import { $, $$, byId, h, on, say } from '/assets/site.js';

on('key-input', 'keydown', (event) => {
  const held = ['Ctrl', 'Alt', 'Shift', 'Meta'].filter((name) => event[`${name.toLowerCase()}Key`] && event.key !== name && !(name === 'Ctrl' && event.key === 'Control'));
  say('last-key', [...held, event.key === ' ' ? 'Space' : event.key].join('+'));
});
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); say('shortcut-result', 'Saved.'); }
  else if (event.key === '?' && !event.target.matches('input')) say('shortcut-result', 'Help is on its way.');
});

const digits = Array.from({ length: 6 }, (_, i) => h('input', { inputmode: 'numeric', maxlength: 1, 'aria-label': `Digit ${i + 1}`, 'data-testid': `otp-${i + 1}` }));
$('#otp').append(...digits);
const checkCode = () => { const code = digits.map((input) => input.value).join(''); say('otp-result', code.length < 6 ? '' : code === '246810' ? 'The code is right.' : 'The code is wrong.'); };
digits.forEach((input, i) => {
  input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, ''); if (input.value) digits[i + 1]?.focus(); checkCode(); });
  input.addEventListener('keydown', ({ key }) => { if (key === 'Backspace' && !input.value) digits[i - 1]?.focus(); });
  input.addEventListener('paste', (event) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    digits.forEach((box, n) => { box.value = pasted[n] ?? ''; });
    digits[Math.min(pasted.length, 5)].focus();
    checkCode();
  });
});

const trap = byId('trap');
on('trap-start', 'click', () => { trap.hidden = false; $('button', trap).focus(); });
trap.addEventListener('keydown', (event) => {
  const buttons = $$('button', trap);
  if (event.key === 'Escape') { trap.hidden = true; byId('trap-start').focus(); }
  if (event.key !== 'Tab') return;
  event.preventDefault();
  buttons[(buttons.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
});
