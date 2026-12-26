import { $, byId, on, say } from '/assets/site.js';

const select = byId('version');
function apply() {
  byId('product-card').dataset.version = select.value;
  $('h2', byId('product-card')).textContent = select.value === 'text' ? 'Trail Bottie' : 'Trail Bottle';
}
const asked = new URLSearchParams(location.search).get('version');
if ([...select.options].some(({ value }) => value === asked)) select.value = asked;
on('version', 'change', apply);
apply();
const tick = () => say('clock', new Date().toLocaleTimeString('en-US'));
setInterval(tick, 1000);
tick();
