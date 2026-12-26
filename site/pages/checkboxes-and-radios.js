import { $, $$, byId, on, say } from '/assets/site.js';

const boxes = $$('#toppings input:not(:disabled)');
const parent = byId('all-toppings');

function refresh() {
  const chosen = boxes.filter((box) => box.checked);
  parent.checked = chosen.length === boxes.length;
  parent.indeterminate = chosen.length > 0 && chosen.length < boxes.length;
  say('toppings-result', chosen.length ? chosen.map((box) => box.value).join(', ') : 'No toppings');
}
parent.addEventListener('change', () => { for (const box of boxes) box.checked = parent.checked; refresh(); });
$('#toppings').addEventListener('change', refresh);
refresh();

for (const radio of $$('input[name=speed]')) radio.addEventListener('change', () => say('speed-result', radio.value));

on('switch', 'click', ({ currentTarget }) => {
  const enabled = currentTarget.getAttribute('aria-checked') !== 'true';
  currentTarget.setAttribute('aria-checked', String(enabled));
  currentTarget.textContent = enabled ? 'On' : 'Off';
  say('switch-result', `Updates are ${enabled ? 'on' : 'off'}.`);
});
